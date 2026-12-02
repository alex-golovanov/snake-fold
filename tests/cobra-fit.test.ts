import { expect, test } from "bun:test";
import { Matrix4, TorusGeometry } from "three";
import folds from "../examples/cobra-conversion/folds.json";
import { cobraMesh } from "../scripts/fit-cobra";
import { validateMoves } from "../src/collision";
import { bridgeShell, scanSolid } from "../src/scan-solid";
import { referenceViews, scoreScan } from "../src/score-scan";

test("the shell fill retains the coil opening and its observed silhouettes", () => {
  const shell = scanSolid(new TorusGeometry(0.6, 0.12, 12, 32), 48);
  const filled = bridgeShell(shell, 0.15);
  expect(referenceViews(filled, 1)).toEqual(referenceViews(shell, 1));
  const [x, y, z] = shell.origin.map((v) => Math.floor(-v / shell.unit));
  const [w, h] = shell.dimensions;
  expect(filled.pixels[x + w * (y + h * z)]).toBe(0);
});

test("each cobra replays from straight and reproduces its scores against the original GLB", async () => {
  const native = scanSolid(await cobraMesh(), 120),
    filled = bridgeShell(native, 0.12);
  expect(folds.solutions.map((s) => s.length)).toEqual([12, 24, 36, 48]);
  expect(folds.target).toEqual(referenceViews(filled));
  for (const s of folds.solutions) {
    const turns = validateMoves(s.length, s.moves);
    const matrix = new Matrix4().fromArray(s.transform);
    expect(scoreScan(filled, turns, matrix)).toEqual(s.scores);
    expect(scoreScan(native, turns, matrix).volume).toBe(s.nativeVolume);
    matrix.setPosition(3, 3, 3);
    const displaced = scoreScan(filled, turns, matrix);
    expect(displaced.volume).toBe(0);
    expect(displaced.front).toBe(0);
  }
});
