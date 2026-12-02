import { Matrix4, Vector3 } from "three";
import { overlap } from "./collision";
import { chain, type Pose } from "./mechanism";
import type { VoxelGrid } from "./scan-solid";
import { scoreScan } from "./score-scan";

export const fitQuality = (s: ReturnType<typeof scoreScan>) =>
  0.5 * s.volume +
  0.25 * Math.min(s.front, s.side, s.top) +
  (0.25 * (s.front + s.side + s.top)) / 3;

// Start each pass with a routed candidate. Refine the registration as one
// rigid body, then try changing either physical tip with the longer part fixed.
export function refineScan(
  model: VoxelGrid,
  turns: number[],
  transform: Matrix4,
  editTips = true,
) {
  let best = {
    turns,
    transform,
    quality: fitQuality(scoreScan(model, turns, transform)),
  };
  function consider(turns: number[], t: Matrix4) {
    const q = fitQuality(scoreScan(model, turns, t));
    if (q > best.quality) best = { turns, transform: t, quality: q };
  }
  const axes = [
    new Vector3(1, 0, 0),
    new Vector3(0, 1, 0),
    new Vector3(0, 0, 1),
  ];
  function place() {
    for (const delta of [0.032, 0.016, 0.008]) {
      for (let rep = 0; rep < 4; rep++) {
        const was = best;
        for (const sign of [-1, 1]) {
          const scale = 1 + sign * delta;
          consider(
            was.turns,
            was.transform
              .clone()
              .premultiply(new Matrix4().makeScale(scale, scale, scale)),
          );
          for (const axis of axes) {
            const offset = axis.clone().multiplyScalar(sign * delta);
            consider(
              was.turns,
              was.transform
                .clone()
                .premultiply(new Matrix4().makeTranslation(offset)),
            );
            consider(
              was.turns,
              was.transform
                .clone()
                .premultiply(
                  new Matrix4().makeRotationAxis(axis, sign * delta * 2),
                ),
            );
          }
        }
        if (was === best) break;
      }
    }
  }
  place();
  if (!editTips) return best;
  const frame = (p: Pose) =>
    new Matrix4().makeBasis(p.x, p.y, p.z).setPosition(p.origin);
  for (let pass = 0; pass < 4; pass++) {
    const was = best;
    const tail = frame(chain(was.turns)[was.turns.length]);
    for (let i = 0; i < turns.length; i++) {
      if (Math.min(i, turns.length - 1 - i) >= 6) continue;
      for (const clicks of [0, 1, -1, 2]) {
        if ((clicks - was.turns[i]) % 4 === 0) continue;
        const candidate = was.turns.slice();
        candidate[i] = clicks;
        const poses = chain(candidate);
        if (poses.some((p, j) => poses.slice(j + 2).some((q) => overlap(p, q))))
          continue;
        const t = was.transform.clone();
        if (i < turns.length / 2)
          t.multiply(tail).multiply(frame(poses[candidate.length]).invert());
        consider(candidate, t);
      }
    }
    if (was === best) break;
  }
  place();
  return best;
}
