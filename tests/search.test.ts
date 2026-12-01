import { expect, test } from "bun:test";
import photo from "../design-demos/assets/seahorse.json";
import swan from "../design-demos/assets/swan.json";
import { validateMoves } from "../src/collision";
import { examples, iou, normalize, segmentImage } from "../src/mask";
import { silhouette } from "../src/projection";
import { readProposal } from "../src/proposal";
import { route, search } from "../src/solver";
import { planUnfold } from "../src/unfold";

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
test("the image search covers the seahorse snout and curled tail with a replayable 24-piece chain", () => {
  const target = Uint8Array.from(photo.mask);
  const figure = search(target, 24);
  const turns = validateMoves(24, figure.moves);
  const result = silhouette(turns, figure.angle, figure.view);
  expect(figure.moves.some((move) => Math.abs(move.clicks) === 1)).toBe(true);
  expect(iou(target, result)).toBe(figure.score);
  expect(figure.score).toBeGreaterThan(0.7);
  function recall(left: number, top: number, right: number, bottom: number) {
    let count = 0,
      hit = 0;
    for (let y = top; y < bottom; y++)
      for (let x = left; x < right; x++) {
        const i = y * 48 + x;
        if (target[i]) {
          count++;
          hit += result[i];
        }
      }
    return hit / count;
  }
  expect(recall(8, 15, 16, 23)).toBeGreaterThan(0.4);
  expect(recall(20, 33, 30, 42)).toBeGreaterThan(0.62);
}, 20000);
test("saved fold steps reproduce the measured view for both subjects at all lengths", () => {
  for (const sample of [photo, swan]) {
    expect(sample.figures.map((f) => f.length)).toEqual([12, 24, 36, 48]);
    for (const f of sample.figures) {
      const turns = validateMoves(f.length, f.moves);
      expect(
        iou(Uint8Array.from(sample.mask), silhouette(turns, f.angle, f.view)),
      ).toBe(f.score);
    }
  }
  expect(swan.figures[1].score).toBeGreaterThan(0.7);
  expect(swan.figures[3].score).toBeGreaterThan(0.75);
});
test("reverse planning finds a clear order when folding from either end fails", () => {
  const target = [0, 1, 0, 2, 1, -1, -1, 0, 0, 2, 0];
  expect(route(target, 12)).toBeNull();
  expect(planUnfold(target, 0)).toBeNull();
  const moves = planUnfold(target, 40);
  if (!moves) throw Error("Expected an unfold route.");
  const canonical = (t: number) => ((t % 4) + 4) % 4;
  expect(validateMoves(12, moves).map(canonical)).toEqual(
    target.map(canonical),
  );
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
