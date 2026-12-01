import { solveViews } from "../src/multiview";

const [file, count, limit, floor] = Bun.argv.slice(2);
if (!file || !count)
  throw Error(
    "Usage: bun scripts/solve-views.ts target.json length [search-budget] [minimum-view-IoU]",
  );
const result = solveViews(
  await Bun.file(file).json(),
  Number(count),
  limit ? Number(limit) : undefined,
  floor ? Number(floor) : 1,
);
console.log(JSON.stringify(result, null, 2));
