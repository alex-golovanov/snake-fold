import { type Mask, SIZE } from "./mask";

// Pixels in narrow tips and gaps have few neighbors of the same color. Give
// them more influence than a pixel in the middle of a large uniform area.
export function profileFit(target: Mask) {
  const weights = new Float32Array(target.length);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      let same = 0,
        count = 0;
      for (let b = Math.max(0, y - 5); b <= Math.min(SIZE - 1, y + 5); b++)
        for (let a = Math.max(0, x - 5); a <= Math.min(SIZE - 1, x + 5); a++) {
          if ((a - x) ** 2 + (b - y) ** 2 > 25) continue;
          count++;
          if (target[b * SIZE + a] === target[i]) same++;
        }
      weights[i] = Math.min(7, (count / same) ** 1.5);
    }
  // Measure recall in spatial bins too. Dropping an entire narrow snout or
  // tail can otherwise cost less than a few stray pixels on a broad torso.
  const binsPerAxis = Math.ceil(SIZE / 8);
  const bins = new Uint8Array(target.length),
    required = new Uint16Array(binsPerAxis ** 2);
  for (let i = 0; i < target.length; i++) {
    bins[i] =
      Math.floor((i % SIZE) / 8) +
      binsPerAxis * Math.floor(Math.floor(i / SIZE) / 8);
    required[bins[i]] += target[i];
  }
  const landmarks = Array.from(required, (_, i) => i).filter(
    (i) => required[i] >= 4,
  );
  const covered = new Uint16Array(required.length);
  return (candidate: Mask) => {
    let hit = 0,
      union = 0;
    covered.fill(0);
    for (let i = 0; i < target.length; i++) {
      if (target[i] || candidate[i]) union += weights[i];
      if (target[i] && candidate[i]) {
        hit += weights[i];
        covered[bins[i]]++;
      }
    }
    const recalls = landmarks
      .map((i) => covered[i] / required[i])
      .sort((a, b) => a - b);
    const count = Math.max(1, Math.ceil(recalls.length * 0.25));
    const weakest = recalls.slice(0, count).reduce((a, b) => a + b, 0) / count;
    return (0.7 * hit) / (union || 1) + 0.3 * weakest;
  };
}
