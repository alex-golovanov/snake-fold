import { Box3, type BufferGeometry, Triangle, Vector3 } from "three";
import type { Point3 } from "./multiview";

export interface VoxelGrid {
  dimensions: Point3;
  origin: Point3;
  unit: number;
  pixels: Uint8Array;
}

// SAM can return a double skin around a solid-looking object. Voxelize its
// surface conservatively and fill enclosed air. Through-holes stay connected
// to the outside and remain empty down to the scan resolution.
export function scanSolid(
  geometry: BufferGeometry,
  resolution = 96,
): VoxelGrid {
  const pos = geometry.getAttribute("position");
  const count = geometry.index?.count ?? pos?.count;
  if (
    !Number.isInteger(resolution) ||
    resolution < 4 ||
    resolution > 256 ||
    !pos ||
    !count ||
    count % 3
  )
    throw Error("Expected triangles and a voxel resolution between 4 and 256.");
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox;
  if (!bounds) throw Error("The mesh has no bounds.");
  const size = bounds.getSize(new Vector3()).toArray();
  if (size.some((s) => !Number.isFinite(s) || s <= 0))
    throw Error("Mesh has empty or invalid bounds.");
  const unit = Math.max(...size) / resolution;
  const origin = bounds.min.toArray().map((n) => n - 1.25 * unit) as Point3;
  const dimensions = size.map((s) => Math.ceil(s / unit) + 3) as Point3;
  const [w, h, d] = dimensions,
    plane = w * h;
  const pixels = new Uint8Array(w * h * d);
  const tri = new Triangle(),
    box = new Box3(),
    extent = new Box3();
  const indexes = geometry.index;
  for (let i = 0; i < count; i += 3) {
    for (const [j, p] of [tri.a, tri.b, tri.c].entries()) {
      p.fromBufferAttribute(pos, indexes?.getX(i + j) ?? i + j);
      p.set(
        (p.x - origin[0]) / unit,
        (p.y - origin[1]) / unit,
        (p.z - origin[2]) / unit,
      );
    }
    extent
      .makeEmpty()
      .expandByPoint(tri.a)
      .expandByPoint(tri.b)
      .expandByPoint(tri.c);
    const lo = extent.min.floor(),
      hi = extent.max.floor();
    for (let z = lo.z; z <= hi.z; z++)
      for (let y = lo.y; y <= hi.y; y++)
        for (let x = lo.x; x <= hi.x; x++) {
          const n = x + w * y + plane * z;
          if (pixels[n]) continue;
          box.min.set(x, y, z);
          box.max.set(x + 1, y + 1, z + 1);
          if (box.intersectsTriangle(tri)) pixels[n] = 1;
        }
  }
  const queue = new Int32Array(pixels.length);
  let head = 0,
    tail = 1;
  pixels[0] = 2;
  const visit = (i: number) => {
    if (!pixels[i]) {
      pixels[i] = 2;
      queue[tail++] = i;
    }
  };
  while (head < tail) {
    const i = queue[head++],
      x = i % w,
      y = Math.floor(i / w) % h;
    if (x > 0) visit(i - 1);
    if (x + 1 < w) visit(i + 1);
    if (y > 0) visit(i - w);
    if (y + 1 < h) visit(i + w);
    if (i >= plane) visit(i - plane);
    if (i + plane < pixels.length) visit(i + plane);
  }
  return {
    dimensions,
    origin,
    unit,
    pixels: pixels.map((v) => Number(v !== 2)),
  };
}

// A single-view reconstruction can leave the underside of a thick feature
// open. Optionally span short gaps between observed surfaces on a scan line,
// restricted to points supported by all three observed silhouettes.
export function bridgeShell(grid: VoxelGrid, maxGap: number): VoxelGrid {
  if (!Number.isFinite(maxGap) || maxGap < 0)
    throw Error("Expected a nonnegative shell gap.");
  const { pixels, dimensions: d, unit } = grid,
    [w, h] = d,
    stride = [1, w, w * h];
  const support = new Uint8Array(pixels.length),
    proposed = pixels.slice();
  for (let a = 0; a < 3; a++) {
    const u = (a + 1) % 3,
      v = (a + 2) % 3;
    for (let x = 0; x < d[u]; x++)
      for (let y = 0; y < d[v]; y++) {
        const base = x * stride[u] + y * stride[v];
        let previous = -1;
        for (let z = 0; z < d[a]; z++) {
          if (!pixels[base + z * stride[a]]) continue;
          if (previous >= 0 && (z - previous - 1) * unit <= maxGap)
            for (let k = previous + 1; k < z; k++)
              proposed[base + k * stride[a]] = 1;
          previous = z;
        }
        if (previous >= 0)
          for (let z = 0; z < d[a]; z++) support[base + z * stride[a]]++;
      }
  }
  return {
    ...grid,
    pixels: proposed.map((v, i) => (support[i] === 3 ? v : 0)),
  };
}
