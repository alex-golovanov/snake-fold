import { Euler, Matrix4, Mesh, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import landmarks from "../examples/cobra-conversion/landmarks.json";
import { type Candidate, fitGrid, guidedSearch } from "../src/guided-fit";
import type { Point3 } from "../src/multiview";
import { bridgeShell, scanSolid } from "../src/scan-solid";

const source = new URL(
  "../examples/cobra-conversion/cobra-sam-v1.glb",
  import.meta.url,
);
export async function cobraMesh() {
  const gltf = await new GLTFLoader().parseAsync(
    await Bun.file(source).arrayBuffer(),
    "",
  );
  const mesh = gltf.scene.getObjectByProperty("isMesh", true);
  if (!(mesh instanceof Mesh)) throw Error("The cobra asset contains no mesh.");
  mesh.updateWorldMatrix(true, false);
  return mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
}
function interpolate(points: number[][], count: number) {
  const ps = points.map((p) => new Vector3(...p)),
    dist = [0];
  for (let i = 1; i < ps.length; i++)
    dist.push(dist[i - 1] + ps[i].distanceTo(ps[i - 1]));
  return Array.from({ length: count }, (_, i) => {
    const at = (i / (count - 1)) * dist[dist.length - 1];
    let j = 0;
    while (j < ps.length - 2 && dist[j + 1] < at) j++;
    return ps[j]
      .clone()
      .lerp(ps[j + 1], (at - dist[j]) / (dist[j + 1] - dist[j]));
  });
}
export type Trial = Candidate & {
  width: number;
  angles: number[];
  offset: number[];
};
if (import.meta.main) {
  const length = Number(Bun.argv[2] ?? 24);
  if (![12, 24, 36, 48].includes(length))
    throw Error("Choose a supported snake length.");
  const output = Bun.argv[3];
  if (!output) throw Error("Supply a local output file for search candidates.");
  const grid = bridgeShell(scanSolid(await cobraMesh()), 0.12);
  const volume = grid.pixels.reduce((a, b) => a + b, 0) * grid.unit ** 3;
  const ideal = Math.cbrt((2 * volume) / length);
  const shortlist: Trial[] = [];
  for (const angles of [
    [0, 0, 0],
    [0, 0, 45],
    [45, 0, 0],
    [0, 45, 0],
    [0, 45, 45],
    [45, 0, 45],
    [0, 22.5, 0],
    [0, -22.5, 0],
    [0, 22.5, 45],
    [0, -22.5, 45],
    [0, 45, -45],
    [45, 22.5, 0],
  ]) {
    const rot = new Matrix4().makeRotationFromEuler(
      new Euler(...angles.map((d) => (d * Math.PI) / 180)),
    );
    for (const scale of [0.84, 0.92, 1, 1.12, 1.25])
      for (const phase of [
        [0, 0, 0],
        [0.5, 0.5, 0.5],
        [0.5, 0, 0.5],
        [0, 0.5, 0],
        [0.5, 0, 0],
        [0, 0, 0.5],
        [0.5, 0.5, 0],
        [0, 0.5, 0.5],
      ]) {
        const width = ideal * scale;
        const geometry = fitGrid(grid, width, rot, phase as Point3);
        let best: Trial | undefined;
        for (const baseShare of [0.4, 0.44, 0.51, 0.57]) {
          const b = Math.max(4, Math.round(length * baseShare)),
            n = Math.max(2, Math.round(length * 0.15));
          const guide = [
            ...interpolate(landmarks.base, b),
            ...interpolate(landmarks.neck, n + 1).slice(1),
            ...interpolate(landmarks.hood, length - b - n + 1).slice(1),
          ];
          const candidates = guidedSearch(geometry, guide, 160);
          const first = candidates[0];
          if (first && (!best || best.quality < first.quality))
            best = {
              ...first,
              width,
              angles,
              offset: geometry.offset.toArray(),
            };
        }
        if (best) shortlist.push(best);
      }
    console.log(
      "Searched",
      length,
      angles.join(","),
      "candidates",
      shortlist.length,
    );
    await Bun.write(output, JSON.stringify(shortlist));
  }
}
