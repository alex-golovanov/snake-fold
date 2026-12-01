import { Quaternion, Vector3 } from "three";
import { frontView, type View, viewMatrix } from "../src/projection";

export function orientation(roll = 0, view: View = frontView) {
  return new Quaternion().setFromRotationMatrix(viewMatrix(roll, view));
}

// The swans' broad supporting face is perpendicular to registered X. Level
// that face and turn slightly about screen Y to show both the breast and flank.
export const restingSwan = orientation(-Math.PI / 2, { yaw: 0.28, pitch: 0 });

export function trackballPoint(
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const radius = Math.max(1, Math.min(width, height) * 0.47);
  const u = (x - width / 2) / radius,
    v = (height / 2 - y) / radius;
  return new Vector3(
    u,
    v,
    Math.sqrt(Math.max(0, 1 - u * u - v * v)),
  ).normalize();
}

const axes = {
  x: new Vector3(1, 0, 0),
  y: new Vector3(0, 1, 0),
  z: new Vector3(0, 0, 1),
};
export function turn(
  camera: Quaternion,
  axis: keyof typeof axes,
  radians: number,
) {
  camera
    .premultiply(new Quaternion().setFromAxisAngle(axes[axis], radians))
    .normalize();
}

export function bindOrbit(
  canvas: HTMLCanvasElement,
  camera: Quaternion,
  paint: () => void,
) {
  let drag: { id: number; point: Vector3; x: number } | undefined;
  const point = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    return trackballPoint(
      e.clientX - rect.left,
      e.clientY - rect.top,
      rect.width,
      rect.height,
    );
  };
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || drag) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, point: point(e), x: e.clientX };
  };
  canvas.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    const next = point(e);
    if (e.shiftKey) turn(camera, "z", (e.clientX - drag.x) * -0.012);
    else
      camera
        .premultiply(new Quaternion().setFromUnitVectors(drag.point, next))
        .normalize();
    drag.point = next;
    drag.x = e.clientX;
    paint();
  };
  canvas.onpointerup =
    canvas.onpointercancel =
    canvas.onlostpointercapture =
      (e) => {
        if (e.pointerId === drag?.id) drag = undefined;
      };
  canvas.onkeydown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const key = e.key.toLowerCase(),
      step = Math.PI / (e.shiftKey ? 180 : 12);
    switch (key) {
      case "arrowleft":
        turn(camera, "y", -step);
        break;
      case "arrowright":
        turn(camera, "y", step);
        break;
      case "arrowup":
        turn(camera, "x", -step);
        break;
      case "arrowdown":
        turn(camera, "x", step);
        break;
      case "q":
        turn(camera, "z", step);
        break;
      case "e":
        turn(camera, "z", -step);
        break;
      default:
        return;
    }
    e.preventDefault();
    paint();
  };
}
