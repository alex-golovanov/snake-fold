import { expect, test } from "bun:test";
import { blockedPair, overlap, validateMoves } from "../src/collision";
import { axis, base, chain, hinge, poseAt, vertices } from "../src/mechanism";
import { stepFrom, stepInstruction } from "../src/playback";

test("square faces stay registered through both signed rotations and intermediate angles", () => {
  for (const twist of [-2, -1, -0.37, 0, 0.53, 1, 2, 4]) {
    const poses = chain([1, twist, -1]);
    for (let i = 1; i < poses.length; i++) {
      const prev = poses[i - 1],
        next = poses[i];
      expect(
        hinge(prev).distanceTo(
          next.origin.clone().addScaledVector(next.y, 0.5),
        ),
      ).toBeLessThan(1e-9);
      expect(axis(prev).dot(next.x)).toBeCloseTo(1);
      expect(next.x.clone().cross(next.y).dot(next.z)).toBeCloseTo(1);
      expect(overlap(prev, next)).toBe(false);
    }
  }
});
test("four clicks return a wedge to the start, reversing a recipe returns every wedge", () => {
  const a = chain([0, 0, 0]),
    b = chain([4, 0, 0]);
  const back = poseAt(
    4,
    [
      { joint: 2, clicks: 1 },
      { joint: 2, clicks: -1 },
    ],
    2,
  );
  for (let i = 0; i < 4; i++) {
    expect(a[i].origin.distanceTo(b[i].origin)).toBeLessThan(1e-9);
    expect(a[i].origin.distanceTo(back[i].origin)).toBeLessThan(1e-9);
  }
});
test("whole quarter turns keep a 72-wedge chain on the lattice", () => {
  const turns = Array.from({ length: 71 }, (_, i) => [1, -1, 2, 0][i % 4]);
  for (const pose of chain(turns)) {
    expect([pose.x, pose.y, pose.z].every((v) => v.lengthSq() === 1)).toBe(
      true,
    );
    expect(
      vertices(pose).every((v) =>
        v.toArray().every((n) => Number.isInteger(n * 2)),
      ),
    ).toBe(true);
  }
});
test("contact is legal, intersecting volumes and an obstructed sweep are detected", () => {
  const poses = chain([0, 2, 0, 0, 0]);
  expect(overlap(base(), base())).toBe(true);
  for (const [turn, intersects] of [
    [0, false],
    [0.5, true],
    [2, false],
  ] as const) {
    const p = chain([turn, 2, 0, 0, 0]);
    expect(overlap(p[0], p[3])).toBe(intersects);
  }
  expect(blockedPair(poses, { joint: 1, clicks: 2 })).toEqual([1, 4]);
  expect(() =>
    validateMoves(6, [
      { joint: 2, clicks: 2 },
      { joint: 1, clicks: 2 },
    ]),
  ).toThrow("Step 2");
});
test("playback holds the prefix stationary and interpolates the moving tail", () => {
  const moves = [{ joint: 2, clicks: 1 }],
    start = poseAt(5, moves, -1),
    mid = poseAt(5, moves, 0.5),
    end = poseAt(5, moves, 2);
  for (let i = 0; i < 2; i++)
    expect(vertices(start[i])).toEqual(vertices(mid[i]));
  expect(mid[2].z.dot(start[2].z)).toBeCloseTo(Math.SQRT1_2);
  expect(end[2].z.dot(start[2].z)).toBeCloseTo(0);
  expect(stepFrom(0.4, -1, 1)).toBe(0);
  expect(stepFrom(0.4, 1, 1)).toBe(1);
  expect(stepFrom(1, 1, 1)).toBe(1);
  expect(stepInstruction({ joint: 3, clicks: -2 })).toBe(
    "Hold wedge 3. Twist the tail clockwise two clicks.",
  );
});
