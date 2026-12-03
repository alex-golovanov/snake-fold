import { Box3, type Quaternion, Vector3 } from "three";
import { hinge, type Pose, vertices } from "../src/mechanism";

const faces = [
  [0, 2, 1],
  [3, 4, 5],
  [0, 1, 4, 3],
  [0, 3, 5, 2],
  [1, 2, 5, 4],
];
type Surface = {
  points: Vector3[];
  depth: number;
  shade: number;
  index: number;
};
export function drawSnake(
  canvas: HTMLCanvasElement,
  poses: Pose[],
  camera: Quaternion,
  {
    active = 0,
    markHinge = false,
    thumbnail = false,
    zoom = 1,
  }: {
    active?: number;
    markHinge?: boolean;
    thumbnail?: boolean;
    zoom?: number;
  } = {},
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(devicePixelRatio, 2);
  if (
    canvas.width !== Math.round(w * dpr) ||
    canvas.height !== Math.round(h * dpr)
  ) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const wedges = poses.map(vertices);
  const points = wedges.flat();
  const pivot = new Box3().setFromPoints(points).getCenter(new Vector3());
  const radius = Math.sqrt(
    points.reduce((max, p) => Math.max(max, p.distanceToSquared(pivot)), 0),
  );
  const surfaces: Surface[] = [];
  let x0 = Infinity,
    x1 = -Infinity,
    y0 = Infinity,
    y1 = -Infinity;
  const light = new Vector3(-0.32, 0.68, 0.78).normalize();
  for (let i = 0; i < poses.length; i++) {
    const points = wedges[i].map((p) => p.sub(pivot).applyQuaternion(camera));
    for (const v of points) {
      x0 = Math.min(x0, v.x);
      x1 = Math.max(x1, v.x);
      y0 = Math.min(y0, v.y);
      y1 = Math.max(y1, v.y);
    }
    for (const ids of faces) {
      const ps = ids.map((id) => points[id]);
      const n = ps[1]
        .clone()
        .sub(ps[0])
        .cross(ps[2].clone().sub(ps[0]))
        .normalize();
      if (n.z < 0.0001) continue;
      surfaces.push({
        points: ps,
        depth: ps.reduce((sum, p) => sum + p.z, 0) / ps.length,
        shade: 0.57 + 0.45 * Math.max(0, n.dot(light)),
        index: i,
      });
    }
  }
  // Still previews can use the figure's projected bounds. Orbit and playback
  // keep their original pivot and scale as the viewing angle changes.
  const scale = thumbnail
    ? 0.84 * Math.min(w / (x1 - x0), h / (y1 - y0))
    : (zoom * 0.44 * Math.min(w, h)) / (radius || 1);
  const cx = thumbnail ? (x0 + x1) / 2 : 0;
  const cy = thumbnail ? (y0 + y1) / 2 : 0;
  const sx = (x: number) => w / 2 + (x - cx) * scale;
  const sv = (y: number) => h / 2 - (y - cy) * scale;
  const castY = sv(y0) + Math.max(3, scale * 0.15);
  ctx.save();
  ctx.translate(sx((x0 + x1) / 2), castY);
  ctx.scale(Math.max(10, (x1 - x0) * scale * 0.5), Math.max(2, scale * 0.14));
  const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  shadow.addColorStop(0, "#080d1355");
  shadow.addColorStop(1, "#080d1300");
  ctx.fillStyle = shadow;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
  surfaces.sort((a, b) => a.depth - b.depth);
  for (const f of surfaces) {
    const base =
      active === f.index + 1
        ? [255, 157, 72]
        : f.index % 2
          ? [228, 238, 216]
          : [67, 179, 144];
    const color = (k: number) =>
      "rgb(" +
      base.map((x) => Math.min(255, Math.round(x * f.shade * k))).join(" ") +
      ")";
    const a = f.points[0],
      b = f.points[Math.floor(f.points.length / 2)];
    const grad = ctx.createLinearGradient(
      sx(a.x),
      sv(a.y),
      sx(b.x) + 0.01,
      sv(b.y) + 0.01,
    );
    grad.addColorStop(0, color(1.05));
    grad.addColorStop(1, color(0.94));
    ctx.beginPath();
    f.points.forEach((v, i) => {
      if (i) ctx.lineTo(sx(v.x), sv(v.y));
      else ctx.moveTo(sx(v.x), sv(v.y));
    });
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = "rgba(13,36,33,.52)";
    ctx.lineWidth = Math.max(0.55, Math.min(1.15, scale * 0.029));
    ctx.lineJoin = "round";
    ctx.stroke();
    if (scale > 7) {
      const mid = f.points
        .reduce((v, p) => v.add(p), new Vector3())
        .multiplyScalar(1 / f.points.length);
      ctx.beginPath();
      f.points.forEach((v, i) => {
        const x = sx(v.x * 0.966 + mid.x * 0.034),
          y = sv(v.y * 0.966 + mid.y * 0.034);
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      });
      ctx.closePath();
      ctx.strokeStyle = "rgba(255,255,255,.21)";
      ctx.lineWidth = 0.65;
      ctx.stroke();
    }
  }
  if (markHinge && active > 0 && active < poses.length) {
    const p = hinge(poses[active - 1])
      .sub(pivot)
      .applyQuaternion(camera);
    const x = sx(p.x),
      y = sv(p.y);
    ctx.beginPath();
    ctx.arc(x, y, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffae55";
    ctx.fill();
    ctx.strokeStyle = "#33231a";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = "600 12px system-ui";
    ctx.lineWidth = 3;
    ctx.strokeText(String(active), x + 8, y - 6);
    ctx.fillStyle = "#ffe8cb";
    ctx.fillText(String(active), x + 8, y - 6);
  }
}
