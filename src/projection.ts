import { Euler, Matrix4 } from "three";
import { type Mask, SIZE } from "./mask";
import { chain, type Pose, vertices } from "./mechanism";

export type View = { yaw: number; pitch: number };
export const frontView: Readonly<View> = { yaw: 0, pitch: 0 };

// Rotate first in the image plane, then around the vertical and horizontal
// screen axes. Use the same transform for matching and for initial playback.
export function viewMatrix(roll: number, view: View = frontView) {
  return new Matrix4().makeRotationFromEuler(
    new Euler(view.pitch, view.yaw, roll, "XYZ"),
  );
}
export function outline(poses: Pose[], angle: number, view?: View): Mask {
  const matrix = viewMatrix(angle, view);
  const patches = poses.map((p) =>
    vertices(p).map((vertex) => {
      const v = vertex.applyMatrix4(matrix);
      return { x: v.x, y: -v.y };
    }),
  );
  const pts = patches.flat(),
    xs = pts.map((p) => p.x),
    ys = pts.map((p) => p.y);
  const x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    y0 = Math.min(...ys),
    y1 = Math.max(...ys);
  const scale = (SIZE - 4) / Math.max(x1 - x0, y1 - y0);
  const mask = new Uint8Array(SIZE ** 2);
  for (const patch of patches) {
    const points = patch.map((p) => ({
      x: (p.x - (x1 + x0) / 2) * scale + SIZE / 2,
      y: (p.y - (y1 + y0) / 2) * scale + SIZE / 2,
    }));
    // A convex prism projects to the convex hull of its six vertices.
    points.sort((a, b) => a.x - b.x || a.y - b.y);
    type Point = (typeof points)[number];
    const cross = (a: Point, b: Point, c: Point) =>
      (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    function half(arr: Point[]) {
      const h: Point[] = [];
      for (const p of arr) {
        while (
          h.length > 1 &&
          cross(h[h.length - 2], h[h.length - 1], p) <= 1e-8
        )
          h.pop();
        h.push(p);
      }
      h.pop();
      return h;
    }
    const poly = half(points).concat(half(points.reverse()));
    if (poly.length < 3) continue;
    const minX = Math.max(0, Math.floor(Math.min(...poly.map((p) => p.x)))),
      maxX = Math.min(SIZE - 1, Math.ceil(Math.max(...poly.map((p) => p.x))));
    const minY = Math.max(0, Math.floor(Math.min(...poly.map((p) => p.y)))),
      maxY = Math.min(SIZE - 1, Math.ceil(Math.max(...poly.map((p) => p.y))));
    for (let y = minY; y <= maxY; y++)
      for (let x = minX; x <= maxX; x++)
        if (
          poly.every(
            (a, i) =>
              cross(a, poly[(i + 1) % poly.length], {
                x: x + 0.5,
                y: y + 0.5,
              }) >= -1e-7,
          )
        )
          mask[y * SIZE + x] = 1;
  }
  return mask;
}
export const silhouette = (turns: number[], angle: number, view?: View) =>
  outline(chain(turns), angle, view);
