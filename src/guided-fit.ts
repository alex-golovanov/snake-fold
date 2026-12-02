import { type Matrix4, Vector3 } from "three";
import { clicks, component, orientations } from "./lattice";
import type { Point3 } from "./multiview";
import type { VoxelGrid } from "./scan-solid";
import { samples } from "./volume";

const frames = orientations.map((f) => ({
  cut: f.cut,
  next: f.next.map((t) => orientations.indexOf(t)),
  step: [1, 2, 3].map((k) => -component(f.y, k)),
  probes: samples.filter(
    (p) =>
      p.reduce(
        (s, n, i) => s + n * (component(f.x, i + 1) + component(f.y, i + 1)),
        0,
      ) < 0,
  ),
}));
export type FitGrid = ReturnType<typeof fitGrid>;
export function fitGrid(
  model: VoxelGrid,
  width: number,
  rotation: Matrix4,
  phase: Point3,
) {
  const { dimensions: md, origin, unit, pixels } = model;
  const inv = rotation.clone().transpose();
  const corners = [0, 1].flatMap((x) =>
    [0, 1].flatMap((y) =>
      [0, 1].map((z) =>
        new Vector3(...[x, y, z].map((n, i) => origin[i] + n * md[i] * unit))
          .applyMatrix4(inv)
          .divideScalar(width),
      ),
    ),
  );
  const min = [0, 1, 2].map(
    (k) => Math.floor(Math.min(...corners.map((p) => p.getComponent(k)))) - 1,
  );
  const dims = [0, 1, 2].map(
    (k) =>
      Math.ceil(Math.max(...corners.map((p) => p.getComponent(k)))) -
      min[k] +
      3,
  ) as Point3;
  const [w, h, d] = dims;
  const offset = new Vector3(
    ...min.map((n, i) => (n + phase[i]) * width),
  ).applyMatrix4(rotation);
  const centers: Vector3[] = [];
  const hits = new Uint8Array(w * h * d * 24);
  const worldProbes = frames.map((f) =>
    f.probes.map((p) =>
      new Vector3(...p).multiplyScalar(width).applyMatrix4(rotation),
    ),
  );
  for (let z = 0; z < d; z++)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const c = new Vector3(x, y, z)
          .multiplyScalar(width)
          .applyMatrix4(rotation)
          .add(offset);
        const id = centers.push(c) - 1;
        for (let f = 0; f < 24; f++) {
          let total = 0;
          for (const p of worldProbes[f]) {
            const a = Math.floor((c.x + p.x - origin[0]) / unit),
              b = Math.floor((c.y + p.y - origin[1]) / unit),
              k = Math.floor((c.z + p.z - origin[2]) / unit);
            if (
              a >= 0 &&
              a < md[0] &&
              b >= 0 &&
              b < md[1] &&
              k >= 0 &&
              k < md[2]
            )
              total += pixels[a + md[0] * (b + md[1] * k)];
          }
          hits[id * 24 + f] = total;
        }
      }
  return { dims, centers, hits, width, rotation, offset };
}
interface Path {
  parent: Path | null;
  cell: number;
  frame: number;
  turn: number;
  score: number;
}
export interface Candidate {
  cell: Point3;
  axes: [number, number];
  turns: number[];
  quality: number;
}
export function guidedSearch(
  grid: FitGrid,
  guide: Vector3[],
  beamWidth: number,
): Candidate[] {
  const {
    dims: [w, h, d],
    hits,
    centers,
    width,
  } = grid;
  const steps = frames.map((f) => f.step[0] + w * (f.step[1] + h * f.step[2]));
  let beam: Path[] = [];
  for (const [depth, point] of guide.entries()) {
    const options: Path[] = [];
    const prior = new Float32Array(centers.length);
    for (let c = 0; c < prior.length; c++) {
      const delta = point.distanceTo(centers[c]) / width;
      prior[c] = delta > 2.65 ? -Infinity : -0.38 * delta * delta;
    }
    const add = (
      cell: number,
      frame: number,
      turn: number,
      parent: Path | null,
    ) => {
      const gain = prior[cell];
      if (!Number.isFinite(gain)) return;
      const cut = frames[frame].cut;
      for (let p = parent; p; p = p.parent)
        if (p.cell === cell && frames[p.frame].cut !== -cut) return;
      options.push({
        cell,
        frame,
        turn,
        parent,
        score: (parent?.score ?? 0) + hits[cell * 24 + frame] / 24 + gain,
      });
    };
    if (depth === 0) {
      for (let c = 0; c < centers.length; c++)
        if (prior[c] > -0.75) for (let f = 0; f < 24; f++) add(c, f, 0, null);
    } else {
      for (const p of beam) {
        const f = frames[p.frame],
          nextCell = p.cell + steps[p.frame];
        const xyz = [
          p.cell % w,
          Math.floor(p.cell / w) % h,
          Math.floor(p.cell / (w * h)),
        ];
        if (f.step.some((s, k) => xyz[k] + s < 0 || xyz[k] + s >= [w, h, d][k]))
          continue;
        for (let j = 0; j < 4; j++) add(nextCell, f.next[j], clicks[j], p);
      }
    }
    options.sort((a, b) => b.score - a.score);
    const perTip = new Uint8Array(hits.length);
    beam = [];
    for (const p of options) {
      const k = p.cell * 24 + p.frame;
      if (perTip[k] >= 3) continue;
      perTip[k]++;
      beam.push(p);
      if (beam.length >= beamWidth) break;
    }
    if (!beam.length) return [];
  }
  const candidates: Candidate[] = [];
  for (const end of beam) {
    const turns: number[] = [];
    let p = end;
    while (p.parent) {
      turns.push(p.turn);
      p = p.parent;
    }
    const f = orientations[p.frame];
    candidates.push({
      turns: turns.reverse(),
      axes: [f.x, f.y],
      cell: [
        p.cell % w,
        Math.floor(p.cell / w) % h,
        Math.floor(p.cell / (w * h)),
      ],
      quality: end.score / guide.length,
    });
  }
  return candidates;
}
