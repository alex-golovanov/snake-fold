import { Vector3 } from "three";
import { poseAt, vertices } from "../src/mechanism";
import { viewMatrix } from "../src/projection";
import type { Figure } from "../src/solver";
import data from "./assets/seahorse.json";
export function thumb(fraction: number) {
  const f: Figure = data.figures[1],
    rotation = viewMatrix(f.angle, f.view),
    faces = [
      [0, 2, 1],
      [3, 4, 5],
      [0, 1, 4, 3],
      [0, 3, 5, 2],
      [1, 2, 5, 4],
    ];
  const polys: { p: Vector3[]; depth: number; color: string }[] = [];
  const all = poseAt(f.length, f.moves, f.moves.length * fraction).map((p) =>
    vertices(p).map((v) => v.applyMatrix4(rotation)),
  );
  all.forEach((ps, i) => {
    for (const ids of faces) {
      const p = ids.map((id) => ps[id]),
        n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize();
      if (n.z < 0.001) continue;
      const z = 0.62 + 0.37 * Math.max(0, n.dot(new Vector3(-0.2, 0.6, 0.77)));
      polys.push({
        p,
        depth: p.reduce((s, v) => s + v.z, 0) / p.length,
        color:
          "rgb(" +
          (i % 2 ? [228, 238, 216] : [67, 179, 144])
            .map((k) => Math.round(z * k))
            .join(" ") +
          ")",
      });
    }
  });
  const ps = all.flat(),
    xx = ps.map((p) => p.x),
    yy = ps.map((p) => -p.y),
    left = Math.min(...xx),
    top = Math.min(...yy);
  return (
    '<svg aria-hidden="true" viewBox="' +
    [
      left - 0.2,
      top - 0.2,
      Math.max(...xx) - left + 0.4,
      Math.max(...yy) - top + 0.4,
    ].join(" ") +
    '">' +
    polys
      .sort((a, b) => a.depth - b.depth)
      .map(
        ({ p, color }) =>
          '<polygon fill="' +
          color +
          '" stroke="#324940" stroke-width=".017" points="' +
          p.map((v) => v.x.toFixed(3) + "," + (-v.y).toFixed(3)).join(" ") +
          '"/>',
      )
      .join("") +
    "</svg>"
  );
}
export const maskSvg =
  '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="currentColor" d="' +
  data.mask
    .map((v, i) =>
      v ? "M" + (i % 48) + " " + Math.floor(i / 48) + "h1v1h-1z" : "",
    )
    .join("") +
  '"/></svg>';
