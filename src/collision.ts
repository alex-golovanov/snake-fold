import { Vector3 } from "three";
import {
  axis,
  center,
  chain,
  hinge,
  type Move,
  type Pose,
  QUARTER,
  type Vec,
  vertices,
} from "./mechanism";

const EPS = 1e-8;
type Hull = { points: Vec[]; normals: Vec[]; edges: Vec[]; center: Vec };
function hull(p: Pose): Hull {
  return {
    points: vertices(p),
    center: center(p),
    normals: [p.x, p.y, p.z, p.x.clone().add(p.y).normalize()],
    edges: [p.x, p.y, p.z, p.x.clone().sub(p.y).normalize()],
  };
}
function axes(a: Hull, b: Hull) {
  const result = [...a.normals, ...b.normals];
  for (const u of a.edges)
    for (const v of b.edges) {
      const n = new Vector3().crossVectors(u, v);
      if (n.lengthSq() > EPS * EPS) result.push(n.normalize());
    }
  return result;
}
function interval(points: Vec[], n: Vec) {
  let min = Infinity,
    max = -Infinity;
  for (const p of points) {
    const d = p.dot(n);
    min = Math.min(d, min);
    max = Math.max(d, max);
  }
  return [min, max];
}
function separated(a: number[], b: number[]) {
  return a[1] <= b[0] + EPS || b[1] <= a[0] + EPS;
}
export function overlap(a: Pose, b: Pose) {
  const aa = hull(a),
    bb = hull(b);
  return !axes(aa, bb).some((n) =>
    separated(interval(aa.points, n), interval(bb.points, n)),
  );
}
// Bound the entire arc of each vertex projected onto a fixed separating axis.
// Its coordinate is c + u*cos(t) + v*sin(t), including extrema inside the turn.
function arcRange(
  points: Vec[],
  n: Vec,
  pivot: Vec,
  spin: Vec,
  lo: number,
  hi: number,
) {
  let min = Infinity,
    max = -Infinity;
  const cosL = Math.cos(lo),
    sinL = Math.sin(lo),
    cosH = Math.cos(hi),
    sinH = Math.sin(hi);
  for (const p of points) {
    const r = p.clone().sub(pivot);
    const axial = spin.dot(r) * spin.dot(n),
      c = pivot.dot(n) + axial;
    const u = r.dot(n) - axial,
      v = spin.clone().cross(r).dot(n);
    const l = c + u * cosL + v * sinL,
      h = c + u * cosH + v * sinH;
    min = Math.min(min, l, h);
    max = Math.max(max, l, h);
    const peak = Math.atan2(v, u);
    const first = peak + Math.ceil((lo - peak) / Math.PI) * Math.PI;
    for (let t = first; t < hi; t += Math.PI) {
      const d = c + u * Math.cos(t) + v * Math.sin(t);
      min = Math.min(min, d);
      max = Math.max(max, d);
    }
  }
  return [min, max];
}
function rotateHull(b: Hull, pivot: Vec, spin: Vec, t: number): Hull {
  const dir = (p: Vec) => p.clone().applyAxisAngle(spin, t);
  const point = (p: Vec) => dir(p.clone().sub(pivot)).add(pivot);
  return {
    points: b.points.map(point),
    normals: b.normals.map(dir),
    edges: b.edges.map(dir),
    center: point(b.center),
  };
}
function clearsArc(
  a: Hull,
  b: Hull,
  pivot: Vec,
  spin: Vec,
  lo: number,
  hi: number,
  depth = 0,
): boolean {
  const mid = (lo + hi) / 2,
    bm = rotateHull(b, pivot, spin, mid);
  let touches = false;
  for (const n of axes(a, bm)) {
    const ar = interval(a.points, n);
    if (!separated(ar, interval(bm.points, n))) continue;
    touches = true;
    if (separated(ar, arcRange(b.points, n, pivot, spin, lo, hi))) return true;
    // Also try an axis fixed to the moving wedge by rotating the held wedge back.
    const local = n.clone().applyAxisAngle(spin, -mid);
    if (
      separated(
        interval(b.points, local),
        arcRange(a.points, local, pivot, spin, -hi, -lo),
      )
    )
      return true;
  }
  // Accept only intervals certified clear; unresolved contacts are rejected.
  return (
    touches &&
    depth < 8 &&
    clearsArc(a, b, pivot, spin, lo, mid, depth + 1) &&
    clearsArc(a, b, pivot, spin, mid, hi, depth + 1)
  );
}
export function blockedPair(
  poses: Pose[],
  move: Move,
): [number, number] | null {
  const pivot = hinge(poses[move.joint - 1]),
    spin = axis(poses[move.joint - 1]);
  const angle = move.clicks * QUARTER,
    lo = Math.min(0, angle),
    hi = Math.max(0, angle);
  const hulls = poses.map(hull);
  const radii = hulls.map((h) => h.center.clone().sub(pivot));
  const along = radii.map((r) => r.dot(spin));
  const radial = radii.map((r, i) =>
    Math.sqrt(Math.max(0, r.lengthSq() - along[i] ** 2)),
  );
  for (let i = 0; i < move.joint; i++)
    for (let j = move.joint; j < poses.length; j++) {
      if (j === i + 1) continue;
      // Each unit prism fits inside a radius sqrt(29)/6 sphere at its centroid.
      if (
        (along[i] - along[j]) ** 2 + (radial[i] - radial[j]) ** 2 >
        29 / 9 + EPS
      )
        continue;
      if (!clearsArc(hulls[i], hulls[j], pivot, spin, lo, hi))
        return [i + 1, j + 1];
    }
  return null;
}
export function validateMoves(length: number, moves: readonly Move[]) {
  const turns = Array<number>(length - 1).fill(0);
  for (const [index, move] of moves.entries()) {
    if (
      !Number.isInteger(move.joint) ||
      move.joint < 1 ||
      move.joint >= length ||
      ![-2, -1, 1, 2].includes(move.clicks)
    )
      throw Error(`Invalid joint or rotation at step ${index + 1}.`);
    const pair = blockedPair(chain(turns), move);
    if (pair)
      throw Error(
        `Step ${index + 1}: wedges ${pair.join(" and ")} cannot clear this turn.`,
      );
    turns[move.joint - 1] += move.clicks;
  }
  return turns;
}
