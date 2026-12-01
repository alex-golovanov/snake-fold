import { expect, test } from "bun:test";
import { Quaternion, Vector3 } from "three";
import {
  orientation,
  restingSwan,
  trackballPoint,
  turn,
} from "../design-demos/orbit";
import raised from "../examples/multiview/swan-raised.json";
import long from "../examples/multiview/swan-long.json";
import { center, poseAt, vertices } from "../src/mechanism";
import {
  registrationMatrix,
  solveViews,
  type SolidTarget,
} from "../src/multiview";

test("edge drag rolls the model without changing its viewing axis", () => {
  const top = trackballPoint(200, 0, 400, 300),
    right = trackballPoint(400, 150, 400, 300);
  const q = new Quaternion().setFromUnitVectors(top, right);
  expect(
    new Vector3(0, 1, 0).applyQuaternion(q).distanceTo(new Vector3(1, 0, 0)),
  ).toBeLessThan(1e-10);
  expect(new Vector3(0, 0, 1).applyQuaternion(q).z).toBeCloseTo(1);
  const camera = orientation();
  for (let i = 0; i < 24; i++) turn(camera, "x", Math.PI / 12);
  expect(camera.angleTo(orientation())).toBeLessThan(1e-6);
});

for (const [name, target] of [
  ["raised bill", raised],
  ["long neck", long],
] as const) {
  test(`the ${name} swan rests with its center of mass above a flat supporting face`, () => {
    const r = solveViews(target as SolidTarget, 24);
    if (r.status !== "solved") throw Error(r.status);
    const { registration, moves } = r.solution;
    const transform = registrationMatrix(registration);
    const poses = poseAt(24, moves, moves.length);
    const orient = (p: Vector3) =>
      p.applyMatrix4(transform).applyQuaternion(restingSwan);
    const pts = poses.flatMap(vertices).map(orient);
    const altitude = Math.min(...pts.map((p) => p.y));
    const contacts = pts.filter((p) => Math.abs(p.y - altitude) < 1e-7);
    const com = poses
      .reduce((v, p) => v.add(orient(center(p))), new Vector3())
      .divideScalar(24);
    // Undo the presentation yaw. The support polygon is a rectangle in XZ.
    const yaw = new Vector3(0, 1, 0);
    for (const p of [com, ...contacts]) p.applyAxisAngle(yaw, -0.28);
    for (const axis of ["x", "z"] as const) {
      expect(com[axis]).toBeGreaterThan(
        Math.min(...contacts.map((p) => p[axis])) + 0.01,
      );
      expect(com[axis]).toBeLessThan(
        Math.max(...contacts.map((p) => p[axis])) - 0.01,
      );
    }
    for (const x of [
      Math.min(...contacts.map((p) => p.x)),
      Math.max(...contacts.map((p) => p.x)),
    ])
      for (const z of [
        Math.min(...contacts.map((p) => p.z)),
        Math.max(...contacts.map((p) => p.z)),
      ])
        expect(
          contacts.some(
            (p) => Math.abs(p.x - x) < 1e-7 && Math.abs(p.z - z) < 1e-7,
          ),
        ).toBe(true);
  });
}
