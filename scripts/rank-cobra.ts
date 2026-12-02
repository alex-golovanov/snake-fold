import { Euler, Matrix4, Vector3 } from "three";
import { validateMoves } from "../src/collision";
import { registrationMatrix } from "../src/multiview";
import { fitQuality, refineScan } from "../src/refine-scan";
import { bridgeShell, scanSolid } from "../src/scan-solid";
import { referenceViews, scoreScan } from "../src/score-scan";
import { planUnfold, route } from "../src/unfold";
import { cobraMesh, type Trial } from "./fit-cobra";

const [folder, output] = Bun.argv.slice(2);
if (!folder || !output)
  throw Error("Supply the candidate directory and result JSON path.");
const mesh = await cobraMesh();
const native = scanSolid(mesh, 120);
const model = bridgeShell(native, 0.12);
const coarse = {
  ...model,
  dimensions: model.dimensions.map((d) => Math.floor(d / 3)) as [
    number,
    number,
    number,
  ],
  unit: model.unit * 3,
  pixels: new Uint8Array(0),
};
const [w, h, d] = coarse.dimensions;
coarse.pixels = Uint8Array.from(
  { length: w * h * d },
  (_, i) =>
    model.pixels[
      3 * (i % w) +
        1 +
        model.dimensions[0] *
          (3 * (Math.floor(i / w) % h) +
            1 +
            model.dimensions[1] * (3 * Math.floor(i / (w * h)) + 1))
    ],
);
const solutions = [];
for (const length of [12, 24, 36, 48]) {
  const candidates: Trial[] = await Bun.file(`${folder}/${length}.json`).json();
  const ranked = candidates
    .map((c) => {
      const rotation = new Matrix4().makeRotationFromEuler(
        new Euler(...c.angles.map((a) => (a * Math.PI) / 180)),
      );
      const position = new Vector3(...c.cell)
        .multiplyScalar(c.width)
        .applyMatrix4(rotation)
        .add(new Vector3(...c.offset));
      rotation.multiply(registrationMatrix({ cell: c.cell, axes: c.axes }));
      const transform = rotation
        .clone()
        .scale(new Vector3(c.width, c.width, c.width));
      transform.setPosition(
        position.sub(new Vector3(0.5, 0.5, 0).applyMatrix4(transform)),
      );
      const scores = scoreScan(coarse, c.turns, transform);
      const quality = fitQuality(scores);
      return { transform, scores, quality, c };
    })
    .sort((a, b) => b.quality - a.quality);
  const finalists = ranked
    .slice(0, 16)
    .flatMap(({ transform, c }) => {
      const tuned = refineScan(coarse, c.turns, transform);
      return [tuned, { turns: c.turns, transform }].map((s) => {
        const scores = scoreScan(model, s.turns, s.transform);
        return { ...s, scores, quality: fitQuality(scores) };
      });
    })
    .sort((a, b) => b.quality - a.quality);
  for (const { transform, scores, quality, turns } of finalists) {
    const moves = route(turns, length) ?? planUnfold(turns, length * 6);
    if (!moves) continue;
    const replay = validateMoves(length, moves);
    if (!replay.every((n, i) => (n - turns[i]) % 4 === 0))
      throw Error("Playback ended at a different pose.");
    solutions.push({
      length,
      moves,
      transform: transform.toArray(),
      scores,
      quality,
      nativeVolume: scoreScan(native, turns, transform).volume,
    });
    console.log(
      JSON.stringify({ length, folds: moves.length, scores, quality }),
    );
    break;
  }
}
if (solutions.length !== 4)
  throw Error("No replayable result for at least one requested length.");
const bounds = mesh.boundingBox;
if (!bounds) throw Error("The scanned mesh has no bounds.");
await Bun.write(
  output,
  `${JSON.stringify(
    {
      bounds: {
        min: bounds.min.toArray(),
        max: bounds.max.toArray(),
      },
      target: referenceViews(model),
      solutions,
    },
    null,
    2,
  )}\n`,
);
