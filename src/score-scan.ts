import { Box3, type Matrix4, Vector3 } from "three";
import { chain, vertices } from "./mechanism";
import type { Point3, Views } from "./multiview";
import type { VoxelGrid } from "./scan-solid";

// Compare both solids on one grid with room for protruding wedges. The same
// translation, rotation and uniform scale apply to the volume and every view.
export function scoreScan(
  model: VoxelGrid,
  turns: number[],
  transform: Matrix4,
) {
  const axes = [0, 1, 2],
    { dimensions: md, origin, unit } = model;
  const shape = chain(turns).map((p) => {
    const transformVertex = (v: Vector3) =>
      v
        .applyMatrix4(transform)
        .sub(new Vector3(...origin))
        .divideScalar(unit);
    const box = new Box3().setFromPoints(vertices(p).map(transformVertex));
    const a = transformVertex(p.origin.clone());
    const frame = [p.x, p.y, p.z].map((dir) => {
      const vec = transformVertex(p.origin.clone().add(dir)).sub(a);
      return vec.divideScalar(vec.lengthSq());
    });
    return { box, a, frame };
  });
  const min = axes.map((k) =>
    Math.min(0, ...shape.map((s) => Math.floor(s.box.min.getComponent(k)))),
  );
  const dims = axes.map(
    (k) =>
      Math.max(
        md[k],
        ...shape.map((s) => Math.ceil(s.box.max.getComponent(k))),
      ) - min[k],
  );
  const [w, h, d] = dims;
  const planes = [
    new Uint8Array(w * h),
    new Uint8Array(d * h),
    new Uint8Array(w * d),
  ];
  let intersection = 0,
    union = 0;
  const voxels = new Uint8Array(w * h * d);
  const mark = (x: number, y: number, z: number, flag: number) => {
    const a = x - min[0],
      b = y - min[1],
      c = z - min[2];
    const id = a + w * (b + h * c);
    if (voxels[id] & flag) return;
    if (voxels[id]) intersection++;
    else union++;
    voxels[id] |= flag;
    planes[0][a + w * b] |= flag;
    planes[1][c + d * b] |= flag;
    planes[2][a + w * c] |= flag;
  };
  for (let z = 0; z < md[2]; z++)
    for (let y = 0; y < md[1]; y++)
      for (let x = 0; x < md[0]; x++)
        if (model.pixels[x + md[0] * (y + md[1] * z)]) mark(x, y, z, 1);
  for (const {
    box,
    a,
    frame: [ex, ey, ez],
  } of shape) {
    for (let z = Math.floor(box.min.z); z < box.max.z; z++)
      for (let y = Math.floor(box.min.y); y < box.max.y; y++)
        for (let x = Math.floor(box.min.x); x < box.max.x; x++) {
          const dx = x + 0.5 - a.x,
            dy = y + 0.5 - a.y,
            dz = z + 0.5 - a.z;
          const u = dx * ex.x + dy * ex.y + dz * ex.z,
            v = dx * ey.x + dy * ey.y + dz * ey.z;
          if (
            u >= 0 &&
            v >= 0 &&
            u + v <= 1 &&
            Math.abs(dx * ez.x + dy * ez.y + dz * ez.z) <= 0.5
          )
            mark(x, y, z, 2);
        }
  }
  const [front, side, top] = planes.map((p) => {
    let hit = 0,
      all = 0;
    for (const value of p) {
      if (value) all++;
      if (value === 3) hit++;
    }
    return hit / (all || 1);
  });
  return { volume: intersection / (union || 1), front, side, top };
}
export function referenceViews(
  grid: VoxelGrid,
  step = 3,
): { views: Views; dimensions: Point3 } {
  const dims = grid.dimensions.map((d) => Math.ceil(d / step)) as Point3;
  const [w, h, d] = dims;
  const masks = [
    new Uint8Array(w * h),
    new Uint8Array(d * h),
    new Uint8Array(w * d),
  ];
  const [sw, sh, sd] = grid.dimensions;
  for (let z = 0; z < sd; z++)
    for (let y = 0; y < sh; y++)
      for (let x = 0; x < sw; x++) {
        if (!grid.pixels[x + sw * (y + sh * z)]) continue;
        const a = Math.floor(x / step),
          b = Math.floor(y / step),
          c = Math.floor(z / step);
        masks[0][a + w * (h - 1 - b)] = 1;
        masks[1][c + d * (h - 1 - b)] = 1;
        masks[2][a + w * (d - 1 - c)] = 1;
      }
  function rows(p: Uint8Array, width: number) {
    return Array.from({ length: p.length / width }, (_, i) =>
      Array.from(p.subarray(i * width, (i + 1) * width), (v) =>
        v ? "f" : "0",
      ).join(""),
    );
  }
  return {
    dimensions: dims,
    views: {
      front: rows(masks[0], w),
      side: rows(masks[1], d),
      top: rows(masks[2], w),
    },
  };
}
