import { expect, test } from "bun:test";
import long from "../examples/multiview/swan-long.json";
import raised from "../examples/multiview/swan-raised.json";
import {
  occupiedSolid,
  type SolidCell,
  type SolidTarget,
  solveViews,
} from "../src/multiview";
import manual from "./fixtures/swan-solid.json";

const ordered = (cells: SolidCell[]) =>
  cells.toSorted((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
const original = manual.map(
  ([x, y, z, cut]) => [x + 1, y, z, cut] as SolidCell,
);
const same = (a: SolidCell, b: SolidCell) => a.every((v, i) => v === b[i]);
for (const [name, input] of [
  ["raised bill", raised],
  ["long neck", long],
] as const) {
  test(`replay the 24-wedge swan with the ${name} and clear the space under the belly`, () => {
    const target = input as SolidTarget;
    const result = solveViews(target, 24);
    if (result.status !== "solved") throw Error(result.status);
    const { moves, registration } = result.solution;
    const actual = occupiedSolid(24, moves, registration);
    expect(ordered(actual)).toEqual(ordered(input.solid as SolidCell[]));
    expect(actual.some(([x, y, z]) => x === 4 && y === 3 && z === 1)).toBe(
      false,
    );
    if (name === "raised bill") {
      expect(original.filter((c) => !actual.some((a) => same(a, c)))).toEqual([
        [4, 3, 1, 12],
      ]);
      expect(actual.filter((c) => !original.some((a) => same(a, c)))).toEqual([
        [0, 3, 1, -12],
      ]);
    } else {
      // In the bird's upright profile the height axis is proportional to -(x+y).
      expect(Math.min(...actual.map(([x, y]) => x + y))).toBeLessThan(
        Math.min(...original.map(([x, y]) => x + y)),
      );
    }
  });
}
