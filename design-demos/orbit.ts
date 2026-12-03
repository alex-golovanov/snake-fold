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
  {
    zoomBy,
    link,
  }: { zoomBy?: (factor: number) => void; link?: HTMLAnchorElement } = {},
) {
  const pointers = new Map<number, PointerEvent>();
  let dragged = false;
  const span = () => {
    const [a, b] = pointers.values();
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  };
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
    if (e.button !== 0 || pointers.size >= (zoomBy ? 2 : 1)) return;
    dragged = false;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
  };
  canvas.onpointermove = (e) => {
    const previous = pointers.get(e.pointerId);
    if (!previous) return;
    if (
      link &&
      !dragged &&
      Math.hypot(e.clientX - previous.clientX, e.clientY - previous.clientY) < 5
    )
      return;
    dragged = true;
    const before = pointers.size === 2 ? span() : 0;
    pointers.set(e.pointerId, e);
    if (pointers.size === 2) {
      const after = span();
      if (before > 0 && after > 0) zoomBy?.(after / before);
      return;
    }
    if (e.shiftKey) turn(camera, "z", (e.clientX - previous.clientX) * -0.012);
    else
      camera
        .premultiply(
          new Quaternion().setFromUnitVectors(point(previous), point(e)),
        )
        .normalize();
    paint();
  };
  canvas.onpointerup =
    canvas.onpointercancel =
    canvas.onlostpointercapture =
      (e) => {
        pointers.delete(e.pointerId);
      };
  if (link)
    link.onclick = (e) => {
      if (e.target === canvas && e.detail && dragged) e.preventDefault();
    };
  if (zoomBy)
    canvas.onwheel = (e) => {
      e.preventDefault();
      const unit =
        e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1;
      zoomBy(Math.exp(-e.deltaY * unit * 0.002));
    };
  const keyboardTarget = link ?? canvas;
  keyboardTarget.onkeydown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const key = e.key.toLowerCase(),
      step = Math.PI / (e.shiftKey ? 180 : 12);
    switch (key) {
      case "+":
      case "=":
      case "-":
        if (!zoomBy) return;
        e.preventDefault();
        zoomBy(key === "-" ? 0.8 : 1.25);
        return;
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
