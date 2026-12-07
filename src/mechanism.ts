import { Vector3 } from "three";

export type Vec = Vector3;
export type Pose = { origin: Vec; x: Vec; y: Vec; z: Vec };
export type Move = { joint: number; clicks: number };
export const LENGTHS = [12, 24, 36, 48] as const;
export type Length = (typeof LENGTHS)[number];
export const QUARTER = Math.PI / 2;
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const base = (): Pose => ({
  origin: v(0, 0, 0),
  x: v(1, 0, 0),
  y: v(0, 1, 0),
  z: v(0, 0, 1),
});
export const hinge = (p: Pose) => p.origin.clone().addScaledVector(p.x, 0.5);
export const axis = (p: Pose) => p.y.clone().negate();
export const center = (p: Pose) =>
  p.origin
    .clone()
    .addScaledVector(p.x, 1 / 3)
    .addScaledVector(p.y, 1 / 3);
export function attach(p: Pose, clicks: number): Pose {
  const x = axis(p);
  let y: Vec;
  // Keep the frame on the lattice at whole quarter turns. Rotating by sin and
  // cos at every joint accumulates error along the chain.
  switch (((clicks % 4) + 4) % 4) {
    case 0:
      y = p.x.clone().negate();
      break;
    case 1:
      y = p.z.clone().negate();
      break;
    case 2:
      y = p.x.clone();
      break;
    case 3:
      y = p.z.clone();
      break;
    default:
      y = p.x
        .clone()
        .negate()
        .applyAxisAngle(x, clicks * QUARTER);
  }
  const z = x.clone().cross(y);
  return { origin: hinge(p).addScaledVector(y, -0.5), x, y, z };
}
export function chain(turns: readonly number[]) {
  const poses = [base()];
  for (const turn of turns) poses.push(attach(poses[poses.length - 1], turn));
  return poses;
}
export function vertices(p: Pose) {
  const low = p.origin.clone().addScaledVector(p.z, -0.5);
  const high = low.clone().add(p.z);
  return [
    low,
    low.clone().add(p.x),
    low.clone().add(p.y),
    high,
    high.clone().add(p.x),
    high.clone().add(p.y),
  ];
}
// The two short rectangular faces are unit squares. Mesh, collision hull and
// silhouette all use this same triangular prism.
export const triangles = [
  0, 2, 1, 3, 4, 5, 0, 1, 4, 0, 4, 3, 0, 3, 5, 0, 5, 2, 1, 2, 5, 1, 5, 4,
];
export function prefix(length: number, moves: readonly Move[], step: number) {
  const turns = Array<number>(length - 1).fill(0);
  for (const { joint, clicks } of moves.slice(0, step))
    turns[joint - 1] += clicks;
  return turns;
}
export function poseAt(
  length: number,
  moves: readonly Move[],
  progress: number,
) {
  const time = Math.max(0, Math.min(moves.length, progress));
  const step = Math.floor(time);
  const turns = prefix(length, moves, step);
  const next = moves[step];
  if (next) turns[next.joint - 1] += next.clicks * (time - step);
  return chain(turns);
}
