import type { Point3, SolidTarget } from "./multiview";

import { sampleInterior } from "./volume";

type Point2 = [number, number];
const cross = ([ax, ay]: Point2, [bx, by]: Point2, [cx, cy]: Point2) =>
  (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
// Nine interior probes per quarter-square. All three orthographic cameras
// use the same origin and wedge width. Mask union includes occluded faces.
const probes: Point2[][] = Array.from({ length: 4 }, (_, sector) => {
  const edges: Point2[] = [
    [0, -0.5],
    [0.5, 0],
    [0, 0.5],
    [-0.5, 0],
  ];
  const [a, b] = edges[sector];
  return [0.33, 0.65, 0.9].flatMap((r) =>
    [-0.65, 0, 0.65].map(
      (t) => [0.5 + r * (a - t * b), 0.5 + r * (b + t * a)] as Point2,
    ),
  );
});
export function meshTarget(
  vertices: Point3[],
  triangles: Point3[],
  wedgeWidth = 1,
  padding: Point3 = [0, 0, 0],
): SolidTarget {
  if (
    !Number.isFinite(wedgeWidth) ||
    wedgeWidth <= 0 ||
    !vertices.length ||
    !triangles.length ||
    !vertices.every((p) => p.length === 3 && p.every(Number.isFinite)) ||
    !triangles.every(
      (t) =>
        t.length === 3 &&
        t.every(
          (i) => Number.isSafeInteger(i) && i >= 0 && i < vertices.length,
        ),
    )
  )
    throw Error(
      "Expected finite mesh vertices, indexed triangles and a positive wedge width.",
    );
  if (
    padding.length !== 3 ||
    !padding.every((v) => Number.isInteger(v) && v >= 0 && v <= 1)
  )
    throw Error("Grid-phase padding must be zero or one cell per axis.");
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  for (const p of vertices)
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], p[k]);
      max[k] = Math.max(max[k], p[k]);
    }
  // OBJ files often repeat vertices across material groups and face seams.
  const keys = vertices.map((p) => p.join(","));
  const edges = new Map<string, number>();
  for (const t of triangles) {
    for (let i = 0; i < 3; i++) {
      const a = keys[t[i]],
        b = keys[t[(i + 1) % 3]];
      const key = a < b ? a + "|" + b : b + "|" + a;
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  }
  if ([...edges.values()].some((n) => n !== 2))
    throw Error("A volume target requires a closed two-manifold mesh.");
  const sizes = max.map((v, i) => (v - min[i]) / wedgeWidth);
  const dimensions = sizes.map(
    (v, i) => Math.max(1, Math.ceil(v - 1e-8)) + padding[i],
  ) as Point3;
  if (dimensions.some((v) => v > 48))
    throw Error(
      "Mesh exceeds 48 wedge widths. Increase the physical wedge width.",
    );
  const points = vertices.map((p) =>
    p.map((v, i) => (v - min[i]) / wedgeWidth + (dimensions[i] - sizes[i]) / 2),
  );
  function raster(u: number, v: number) {
    const w = dimensions[u],
      h = dimensions[v],
      coverage = new Uint16Array(w * h * 4);
    for (const indices of triangles) {
      const ps = indices.map((i) => [points[i][u], points[i][v]] as Point2),
        [a, b, c] = ps;
      const sign = Math.sign(cross(a, b, c));
      if (!sign) continue;
      const left = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))),
        right = Math.min(w, Math.ceil(Math.max(a[0], b[0], c[0])));
      const bottom = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))),
        top = Math.min(h, Math.ceil(Math.max(a[1], b[1], c[1])));
      for (let y = bottom; y < top; y++)
        for (let x = left; x < right; x++)
          for (let s = 0; s < 4; s++) {
            const id = ((h - 1 - y) * w + x) * 4 + s;
            for (let i = 0; i < probes[s].length; i++) {
              if (coverage[id] & (1 << i)) continue;
              const [dx, dy] = probes[s][i],
                p: Point2 = [x + dx, y + dy];
              if (
                sign * cross(a, b, p) >= -1e-9 &&
                sign * cross(b, c, p) >= -1e-9 &&
                sign * cross(c, a, p) >= -1e-9
              )
                coverage[id] |= 1 << i;
            }
          }
    }
    const rows: string[] = [];
    for (let y = 0; y < h; y++) {
      let row = "";
      for (let x = 0; x < w; x++) {
        let bits = 0;
        for (let s = 0; s < 4; s++) {
          const hits = coverage[(y * w + x) * 4 + s]
            .toString(2)
            .replaceAll("0", "").length;
          if (hits >= 5) bits |= 1 << s;
        }
        row += bits.toString(16);
      }
      rows.push(row);
    }
    return rows;
  }
  return {
    dimensions,
    interior: sampleInterior(points, triangles, dimensions),
    views: { front: raster(0, 1), side: raster(2, 1), top: raster(0, 2) },
  };
}
