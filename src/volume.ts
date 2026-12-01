import { component, type Frame } from "./lattice";

// The 48 signed permutations of one point represent the equal-volume regions
// between a cell's symmetry planes. Every legal wedge contains exactly 24.
export type SampledCell = [number, number, number, string];
export const samples: [number, number, number][] = [];
for (const x of [1, 3, 5])
  for (const y of [1, 3, 5]) {
    if (x === y) continue;
    const z = 9 - x - y;
    for (const sx of [-1, 1])
      for (const sy of [-1, 1])
        for (const sz of [-1, 1])
          samples.push([(sx * x) / 14, (sy * y) / 14, (sz * z) / 14]);
  }
export function wedgeSamples(frame: Frame): bigint {
  const normal = [1, 2, 3].map(
    (k) => component(frame.x, k) + component(frame.y, k),
  );
  return samples.reduce(
    (mask, p, i) =>
      p[0] * normal[0] + p[1] * normal[1] + p[2] * normal[2] < 0
        ? mask | (1n << BigInt(i))
        : mask,
    0n,
  );
}
export function population(mask: bigint) {
  let count = 0;
  for (let bits = mask; bits; bits &= bits - 1n) count++;
  return count;
}

type Point = [number, number, number];
// Cast parallel scan lines through a closed triangle mesh, in the same frame
// used by all three cameras. Crossing parity also preserves enclosed cavities.
export function sampleInterior(
  points: number[][],
  triangles: Point[],
  dimensions: Point,
): SampledCell[] {
  const [w, h, d] = dimensions;
  const columns = new Map<number, number[]>();
  const at = (y: number, z: number) => {
    const key = y + z * (14 * h);
    const existing = columns.get(key);
    if (existing) return existing;
    const crossings: number[] = [];
    // A sub-sample offset avoids hitting edges shared by two polygons.
    const py = y / 14 + 1.23e-8,
      pz = z / 14 + 2.17e-8;
    for (const [ia, ib, ic] of triangles) {
      const a = points[ia],
        b = points[ib],
        c = points[ic];
      if (
        py < Math.min(a[1], b[1], c[1]) ||
        py > Math.max(a[1], b[1], c[1]) ||
        pz < Math.min(a[2], b[2], c[2]) ||
        pz > Math.max(a[2], b[2], c[2])
      )
        continue;
      const by = b[1] - a[1],
        bz = b[2] - a[2],
        cy = c[1] - a[1],
        cz = c[2] - a[2],
        det = by * cz - bz * cy;
      if (Math.abs(det) < 1e-14) continue;
      const u = ((py - a[1]) * cz - (pz - a[2]) * cy) / det,
        v = (by * (pz - a[2]) - bz * (py - a[1])) / det;
      if (u >= 0 && v >= 0 && u + v <= 1)
        crossings.push(a[0] + u * (b[0] - a[0]) + v * (c[0] - a[0]));
    }
    crossings.sort((a, b) => a - b);
    if (crossings.length % 2)
      throw Error(
        "Open mesh at an interior scan line. Supply a closed solid or three registered views.",
      );
    columns.set(key, crossings);
    return crossings;
  };
  const result: SampledCell[] = [];
  for (let z = 0; z < d; z++)
    for (let y = 0; y < h; y++) {
      const masks = Array<bigint>(w).fill(0n);
      for (const [i, [ox, oy, oz]] of samples.entries()) {
        const crossings = at(
          Math.round((y + 0.5 + oy) * 14),
          Math.round((z + 0.5 + oz) * 14),
        );
        let edge = 0;
        for (let x = 0; x < w; x++) {
          while (edge < crossings.length && crossings[edge] < x + 0.5 + ox)
            edge++;
          if (edge % 2) masks[x] |= 1n << BigInt(i);
        }
      }
      masks.forEach((v, x) => {
        if (v) result.push([x, y, z, v.toString(16)]);
      });
    }
  return result;
}
