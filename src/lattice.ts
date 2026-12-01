// Face-adjacent unit cells contain the bounding cubes of the wedges.
// A wedge fills exactly the half on the inner side of its hypotenuse.
type Axis = number; // signed 1, 2, 3 for x, y, z
export type Frame = {
  x: Axis;
  y: Axis;
  z: Axis;
  cut: number;
  footprint: number;
  next: Frame[];
};
export const component = (a: Axis, k: number) =>
  Math.abs(a) === k ? Math.sign(a) : 0;
const cross = (x: Axis, y: Axis) =>
  Math.sign(x * y) *
  ((Math.abs(x) % 3) + 1 === Math.abs(y) ? 1 : -1) *
  (6 - Math.abs(x) - Math.abs(y));
const frames = new Map<number, Frame>();
export const frameKey = (x: Axis, y: Axis) => x * 8 + y;
const axes = [1, -1, 2, -2, 3, -3];
export const clicks = [0, 1, -1, 2];
for (const x of axes)
  for (const y of axes) {
    if (Math.abs(x) === Math.abs(y)) continue;
    const z = cross(x, y),
      nx = component(x, 1) + component(y, 1),
      ny = component(x, 2) + component(y, 2),
      nz = component(x, 3) + component(y, 3);
    const footprint =
      Math.abs(z) !== 3
        ? 15
        : Number(ny > 0) +
          2 * Number(nx < 0) +
          4 * Number(ny < 0) +
          8 * Number(nx > 0);
    frames.set(frameKey(x, y), {
      x,
      y,
      z,
      cut: nx * 9 + ny * 3 + nz,
      footprint,
      next: [],
    });
  }
export function frameFor(x: Axis, y: Axis): Frame {
  const frame = frames.get(frameKey(x, y));
  if (!frame) throw Error("Invalid wedge orientation.");
  return frame;
}
for (const f of frames.values())
  f.next = [-f.x, -f.z, f.z, f.x].map((y) => frameFor(-f.y, y));

export const orientations = Array.from(frames.values());
