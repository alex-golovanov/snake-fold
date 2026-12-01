import { type Mask, SIZE } from "./mask";

// Fast flat projection for the stochastic refinement pass. Each unit cell
// stores the right-angle corner of every triangular half occupying it.
function rasterFit(turns: number[], angle: number, target: Mask) {
  const n = turns.length + 1,
    span = 2 * n + 3,
    offset = n + 1;
  const cells = new Uint8Array(span * span);
  let ox = 0,
    oy = 0,
    dx = 1,
    dy = 0,
    ex = 0,
    ey = 1;
  let left = Infinity,
    right = -Infinity,
    bottom = Infinity,
    top = -Infinity;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  for (let i = 0; i < n; i++) {
    const x = ox + Math.min(0, dx, ex),
      y = oy + Math.min(0, dy, ey);
    const id = (y + offset) * span + x + offset,
      corner = ox - x + 2 * (oy - y);
    if (cells[id] && cells[id] !== 1 << (3 - corner)) return 0;
    cells[id] |= 1 << corner;
    for (let k = 0; k < 3; k++) {
      const a = ox + (k === 1 ? dx : k === 2 ? ex : 0),
        b = oy + (k === 1 ? dy : k === 2 ? ey : 0);
      const u = c * a - s * b,
        v = s * a + c * b;
      left = Math.min(left, u);
      right = Math.max(right, u);
      bottom = Math.min(bottom, v);
      top = Math.max(top, v);
    }
    const sign = turns[i] === 2 ? 1 : -1;
    if (sign === -1) {
      ox += dx;
      oy += dy;
    }
    [dx, dy, ex, ey] = [-ex, -ey, sign * dx, sign * dy];
  }
  const scale = Math.max(right - left, top - bottom) / (SIZE - 4),
    mx = (left + right) / 2,
    my = (bottom + top) / 2;
  let intersection = 0,
    union = 0;
  for (let j = 1; j < SIZE; j += 2)
    for (let i = 1; i < SIZE; i += 2) {
      const u = mx + (i + 0.5 - SIZE / 2) * scale,
        v = my - (j + 0.5 - SIZE / 2) * scale;
      const x = c * u + s * v,
        y = -s * u + c * v,
        ix = Math.floor(x),
        iy = Math.floor(y);
      const bits = cells[(iy + offset) * span + ix + offset] ?? 0,
        fx = x - ix,
        fy = y - iy;
      const inside = !!(
        (bits & 1 && fx + fy <= 1) ||
        (bits & 2 && fy <= fx) ||
        (bits & 4 && fx <= fy) ||
        (bits & 8 && fx + fy >= 1)
      );
      const on = !!target[j * SIZE + i];
      if (inside || on) union++;
      if (inside && on) intersection++;
    }
  return intersection / (union || 1);
}
type Candidate = { turns: number[]; angle: number; score: number };
export function refine(
  mask: Mask,
  seeds: Candidate[],
  reachable: (turns: number[]) => boolean,
): Candidate[] {
  if (!seeds.length) return [];
  let seed = 76213;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let beam = seeds
    .slice(0, 22)
    .map((s) => ({ ...s, score: rasterFit(s.turns, s.angle, mask) }));
  const seen = new Set<string>();
  for (let pass = 0; pass < 24; pass++) {
    const options = [...beam];
    for (const parent of beam)
      for (let trial = 0; trial < 20; trial++) {
        const turns = parent.turns.slice(),
          n = turns.length,
          i = Math.floor(random() * n);
        let angle = parent.angle;
        if (trial < 2) angle += (Math.PI / 12) * (trial ? 1 : -1);
        else if (trial < 6) {
          const j = (i + 1 + Math.floor(random() * 5)) % n;
          [turns[i], turns[j]] = [turns[j], turns[i]];
        } else {
          turns[i] = 2 - turns[i];
          if (trial % 4 === 0) {
            const j = Math.floor(random() * n);
            turns[j] = 2 - turns[j];
          }
        }
        angle =
          ((((Math.round((angle * 12) / Math.PI) % 24) + 24) % 24) * Math.PI) /
          12;
        const key = `${turns.join("")}@${angle}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const score = rasterFit(turns, angle, mask);
        if (score > 0) options.push({ turns, angle, score });
      }
    options.sort((a, b) => b.score - a.score);
    beam = [];
    const distinct = new Set<string>();
    for (const option of options) {
      const key = option.turns.join("");
      if (distinct.has(key)) continue;
      distinct.add(key);
      if (!reachable(option.turns)) continue;
      beam.push(option);
      if (beam.length === 20) break;
    }
  }
  return beam;
}
