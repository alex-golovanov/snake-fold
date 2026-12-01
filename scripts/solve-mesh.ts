import { Mesh } from "three";
import { OBJLoader } from "three/addons/loaders/OBJLoader.js";
import { meshTarget } from "../src/mesh-target";
import { type Point3, solveViews } from "../src/multiview";

const [file, length, unit = "1", floor = "1", budget = "200000"] =
  Bun.argv.slice(2);
if (!file || !length)
  throw Error(
    "Usage: bun scripts/solve-mesh.ts model.obj length [wedge-width] [minimum-view-IoU] [budget]",
  );
const group = new OBJLoader().parse(await Bun.file(file).text());
const vertices: Point3[] = [],
  triangles: Point3[] = [];
group.traverse((object) => {
  if (!(object instanceof Mesh)) return;
  const geometry = object.geometry,
    positions = geometry.getAttribute("position"),
    base = vertices.length;
  for (let i = 0; i < positions.count; i++)
    vertices.push([positions.getX(i), positions.getY(i), positions.getZ(i)]);
  const count = geometry.index?.count ?? positions.count;
  for (let i = 0; i < count; i += 3)
    triangles.push(
      [0, 1, 2].map(
        (j) => base + (geometry.index?.getX(i + j) ?? i + j),
      ) as Point3,
    );
});
const target = meshTarget(vertices, triangles, Number(unit));
const result = solveViews(
  target,
  Number(length),
  Number(budget),
  Number(floor),
);
console.log(JSON.stringify({ target, result }, null, 2));
