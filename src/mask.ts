export const SIZE = 48;
export type Mask = Uint8Array;
export type Target = { name: string; mask: Mask };
export function normalize(raw: ArrayLike<number>, w: number, h: number): Mask {
  let left = w,
    right = -1,
    top = h,
    bottom = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (raw[y * w + x]) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
  if (right < left)
    throw Error(
      "The outline is empty. Try a darker subject on a plain background.",
    );
  const out = new Uint8Array(SIZE ** 2),
    scale = (SIZE - 4) / Math.max(right - left + 1, bottom - top + 1);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const sx = Math.floor(
        (x + 0.5 - SIZE / 2) / scale + (left + right + 1) / 2,
      );
      const sy = Math.floor(
        (y + 0.5 - SIZE / 2) / scale + (top + bottom + 1) / 2,
      );
      if (sx >= left && sx <= right && sy >= top && sy <= bottom)
        out[y * SIZE + x] = raw[sy * w + sx] ? 1 : 0;
    }
  return out;
}
export function segmentImage(
  data: Uint8ClampedArray,
  w: number,
  h: number,
): Mask {
  const edges: number[][] = [[], [], []];
  let transparent = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = 4 * (y * w + x);
      if (data[i + 3] < 32) transparent++;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1)
        for (let k = 0; k < 3; k++) edges[k].push(data[i + k]);
    }
  const bg = edges.map(
    (a) => a.sort((a, b) => a - b)[Math.floor(a.length / 2)],
  );
  const raw = new Uint8Array(w * h);
  for (let i = 0; i < raw.length; i++) {
    const j = i * 4;
    raw[i] = Number(
      transparent > raw.length * 0.04
        ? data[j + 3] > 100
        : data[j + 3] > 100 &&
            Math.hypot(
              data[j] - bg[0],
              data[j + 1] - bg[1],
              data[j + 2] - bg[2],
            ) > 72,
    );
  }
  return normalize(raw, w, h);
}
export function iou(a: Mask, b: Mask) {
  let union = 0,
    intersection = 0;
  for (let i = 0; i < a.length; i++) {
    union += a[i] | b[i];
    intersection += a[i] & b[i];
  }
  return intersection / (union || 1);
}
type Point = readonly [number, number];
export function polygonMask(points: readonly Point[]): Mask {
  const raw = new Uint8Array(SIZE ** 2);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const a = points[i],
          b = points[j],
          px = (x + 0.5) / SIZE,
          py = (y + 0.5) / SIZE;
        if (
          a[1] > py !== b[1] > py &&
          px < ((b[0] - a[0]) * (py - a[1])) / (b[1] - a[1]) + a[0]
        )
          inside = !inside;
      }
      raw[y * SIZE + x] = Number(inside);
    }
  return normalize(raw, SIZE, SIZE);
}
export const examples: Target[] = [
  {
    name: "Swan",
    mask: polygonMask([
      [0.04, 0.62],
      [0.2, 0.69],
      [0.45, 0.65],
      [0.54, 0.7],
      [0.64, 0.76],
      [0.71, 0.7],
      [0.7, 0.57],
      [0.63, 0.43],
      [0.59, 0.3],
      [0.62, 0.17],
      [0.72, 0.1],
      [0.83, 0.12],
      [0.9, 0.2],
      [0.98, 0.26],
      [0.84, 0.25],
      [0.76, 0.22],
      [0.72, 0.26],
      [0.72, 0.34],
      [0.81, 0.49],
      [0.87, 0.63],
      [0.86, 0.76],
      [0.77, 0.85],
      [0.61, 0.91],
      [0.32, 0.9],
      [0.17, 0.82],
    ]),
  },
  {
    name: "Lightning",
    mask: polygonMask([
      [0.5, 0.04],
      [0.82, 0.04],
      [0.6, 0.39],
      [0.83, 0.39],
      [0.21, 0.97],
      [0.4, 0.56],
      [0.19, 0.56],
    ]),
  },
  {
    name: "Sailboat",
    mask: polygonMask([
      [0.08, 0.72],
      [0.46, 0.72],
      [0.46, 0.09],
      [0.5, 0.04],
      [0.82, 0.66],
      [0.52, 0.66],
      [0.52, 0.72],
      [0.95, 0.72],
      [0.78, 0.91],
      [0.24, 0.91],
    ]),
  },
];
