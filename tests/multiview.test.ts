import { expect, test } from "bun:test";
import ball from "../examples/multiview/ball.json";
import duck from "../examples/multiview/duck.json";
import ring from "../examples/multiview/ring.json";
import swan from "../examples/multiview/swan.json";
import { meshTarget } from "../src/mesh-target";
import {
  occupiedSolid,
  type Point3,
  projections,
  type SolidCell,
  type SolidTarget,
  solveViews,
} from "../src/multiview";
import duckSolid from "./fixtures/duck-solid.json";
import swanSolid from "./fixtures/swan-solid.json";

for (const [name, target, expected] of [
  ["duck", duck, duckSolid],
  ["swan", swan, swanSolid],
] as const) {
  test(
    "recover the full " +
      name +
      " volume from three views and replay from straight",
    () => {
      const result = solveViews(target as SolidTarget, 24);
      if (result.status !== "solved") throw Error(result.status);
      const f = result.solution,
        cells = occupiedSolid(f.length, f.moves, f.registration);
      expect(projections(target.dimensions as Point3, cells)).toEqual(
        target.views,
      );
      expect(
        cells.sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]),
      ).toEqual(expected as SolidCell[]);
    },
  );
}
test("a missing side view cannot be compensated by perfect front and top views", () => {
  const target = {
    ...duck,
    views: {
      ...duck.views,
      side: duck.views.side.map((r) => "0".repeat(r.length)),
    },
  } as SolidTarget;
  expect(solveViews(target, 24).status).toBe("exhausted");
  expect(solveViews(duck as SolidTarget, 24, 1).status).toBe("budget");
});
test("noisy data is accepted only when each projection meets the requested threshold", () => {
  const target = {
    ...duck,
    views: { ...duck.views, front: ["00b0", ...duck.views.front.slice(1)] },
  } as SolidTarget;
  expect(solveViews(target, 24).status).toBe("exhausted");
  const result = solveViews(target, 24, 200000, 0.96);
  if (result.status !== "solved") throw Error(result.status);
  for (const score of Object.values(result.solution.scores))
    expect(score).toBeGreaterThanOrEqual(0.96);
  expect(result.solution.scores.front).toBeLessThan(1);
});
test("three registered mesh projections retain the hole and true thickness of an extruded washer", () => {
  const vertices: Point3[] = [],
    triangles: Point3[] = [];
  for (const z of [0, 1])
    for (const r of [2, 1])
      for (const [x, y] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ])
        vertices.push([r * x, r * y, z]);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    for (const [a, b, c, d] of [
      [i, j, 4 + j, 4 + i],
      [8 + i, 8 + j, 12 + j, 12 + i],
      [i, j, 8 + j, 8 + i],
      [4 + i, 4 + j, 12 + j, 12 + i],
    ])
      triangles.push([a, b, c], [a, c, d]);
  }
  const target = meshTarget(vertices, triangles);
  expect(target).toEqual(ring as SolidTarget);
  const result = solveViews(target, 12);
  if (result.status !== "solved") throw Error(result.status);
  expect(result.solution.scores).toEqual({ front: 1, side: 1, top: 1 });
  expect(result.solution.volumeIoU).toBe(1);
  // Preserve all three silhouettes but change the material inside the object.
  expect(
    solveViews({ ...target, interior: target.interior?.slice(1) }, 12).status,
  ).toBe("exhausted");
  expect(solveViews({ ...target, solid: [] }, 12).status).toBe("exhausted");
});

test("a hollow faceted ball matches the full prescribed solid behind three identical views", () => {
  const target = ball as SolidTarget;
  const faces = target.solid ?? [];
  const center: SolidCell = [1, 1, 1, 127];
  expect(projections(target.dimensions, [...faces, center])).toEqual(
    target.views,
  );
  const result = solveViews(target, 24);
  if (result.status !== "solved") throw Error(result.status);
  const { moves, registration } = result.solution;
  const cells = occupiedSolid(24, moves, registration);
  expect(
    cells.sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]),
  ).toEqual(faces);
  expect(cells.some(([x, y, z]) => x === 1 && y === 1 && z === 1)).toBe(false);
});
