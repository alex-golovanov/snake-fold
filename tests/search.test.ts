import { expect, test } from "bun:test";
import { validateMoves } from "../src/collision";
import { examples, iou, normalize, segmentImage } from "../src/mask";
import { silhouette } from "../src/projection";
import { readProposal } from "../src/proposal";
import { search } from "../src/solver";

test("local alpha and background extraction produce the same cropped silhouette", () => {
  const raw = new Uint8Array(100);
  raw[24] = raw[25] = raw[35] = 1;
  for (const alpha of [false, true]) {
    const data = new Uint8ClampedArray(400);
    for (let i = 0; i < raw.length; i++) {
      const color = raw[i] ? 20 : 244;
      data.set([color, color, color, alpha && !raw[i] ? 0 : 255], 4 * i);
    }
    expect(segmentImage(data, 10, 10)).toEqual(normalize(raw, 10, 10));
  }
  expect(() => normalize([], 0, 0)).toThrow("empty");
});
test("compare lengths using the projected, replayed result", () => {
  for (const length of [12, 24]) {
    const t = examples[0].mask,
      figure = search(t, length);
    expect(figure.moves.length).toBeGreaterThan(0);
    const turns = validateMoves(length, figure.moves);
    expect(turns.length).toBe(length - 1);
    expect(iou(t, silhouette(turns, figure.angle))).toBe(figure.score);
    expect(figure.score).toBeGreaterThan(0.38);
  }
});
test("AI imports accept outlines and spatial moves, and reject malformed or obstructed ones", () => {
  const read = (data: unknown) =>
    readProposal(JSON.stringify(data), examples[0].mask);
  expect(
    read({ version: 1, rows: [".#..", "..#.", "###.", "...."] }),
  ).toHaveProperty("target");
  expect(
    read({ version: 1, length: 12, moves: [{ joint: 5, clicks: -1 }] }),
  ).toHaveProperty("figure.moves.0.clicks", -1);
  for (const invalid of [
    { rows: ["...."] },
    { version: 1, rows: ["....", "....", "....", "...."] },
    { version: 1, length: 11, moves: [] },
    { version: 1, length: 12, moves: [{ joint: 12, clicks: 1 }] },
    {
      version: 1,
      length: 12,
      moves: [
        { joint: 2, clicks: 2 },
        { joint: 1, clicks: 2 },
      ],
    },
  ])
    expect(() => read(invalid)).toThrow();
});
