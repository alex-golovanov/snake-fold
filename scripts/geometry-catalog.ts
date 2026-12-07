import target from "../examples/multiview/ball.json";
import { type CatalogRecord, stepCodes } from "../src/catalog";
import { validateMoves } from "../src/collision";
import { solveViews, type SolidTarget } from "../src/multiview";

// This edition has a single allowlisted input, the authored exact-cell target.
// Keep archived catalog records and their assets out of the browser bundle.
export function geometryCatalog(): CatalogRecord[] {
  const length = 24;
  const result = solveViews(target as SolidTarget, length);
  if (result.status !== "solved") throw Error("The Hollow ball did not solve.");
  const { moves, scores } = result.solution;
  if (Object.values(scores).some((score) => score !== 1))
    throw Error("The Hollow ball does not match all three views.");
  return [
    {
      id: "hollow-ball",
      name: "Hollow ball",
      credit: "Alex Golovanov",
      source: "https://github.com/alex-golovanov/snake-fold/blob/0559bc7/docs/multiview.md#what-the-examples-establish",
      collection: "geometry",
      tags: ["Geometry"],
      camera: [-0.3, 0.63, -0.42],
      pose: validateMoves(length, moves).map((turn) => ((turn % 4) + 4) % 4).join(""),
      steps: moves.map(({ joint, clicks }) => [joint, clicks]),
      notation: stepCodes(moves).join("-"),
      route: "computed",
      omitted: [],
    },
  ];
}
