import {
  AmbientLight,
  Box3,
  Color,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  Scene,
  Shape,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { axis, hinge, type Pose, vertices } from "./mechanism";

import { frontView, type View, viewMatrix } from "./projection";

export class Viewer {
  private scene = new Scene();
  private camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 500);
  private controls: OrbitControls;
  private renderer: WebGLRenderer;
  private body = new Group();
  private fitSize = 10;
  private poses: Pose[] = [];
  private angle = 0;
  private view: View = frontView;
  private obs: ResizeObserver;
  private layout = new Matrix4();
  private materials = [0x345aed, 0xcae5ef, 0xfc743b].map(
    (color) =>
      new MeshStandardMaterial({ color, roughness: 0.37, metalness: 0.035 }),
  );
  private wedge: ExtrudeGeometry;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setClearColor(new Color(0xf4f1e9), 0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enablePan = false;
    this.controls.minZoom = 0.35;
    this.controls.maxZoom = 6;
    this.controls.addEventListener("change", () => this.draw());
    this.scene.add(new AmbientLight(0xfffcf5, 1.65), this.body);
    for (const [x, y, z, power, color] of [
      [4, 7, 9, 2.4, 0xfff6dd],
      [-4, -2, 3, 0.8, 0xc0e1ff],
      [3, -2, -5, 1.4, 0xffffff],
    ]) {
      const light = new DirectionalLight(color, power);
      light.position.set(x, y, z);
      this.scene.add(light);
    }
    const shape = new Shape();
    shape.moveTo(0.022, 0.022);
    shape.lineTo(0.952, 0.022);
    shape.lineTo(0.022, 0.952);
    shape.closePath();
    this.wedge = new ExtrudeGeometry(shape, {
      depth: 0.942,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelThickness: 0.018,
      bevelSize: 0.014,
      steps: 1,
    });
    this.wedge.translate(0, 0, -0.471);
    this.obs = new ResizeObserver(() => this.resize());
    this.obs.observe(canvas);
  }
  show(
    poses: Pose[],
    angle: number,
    active = 0,
    frame = false,
    view: View = frontView,
  ) {
    this.poses = poses;
    this.angle = angle;
    this.view = view;
    if (this.body.children.length !== poses.length) {
      this.body.clear();
      for (const _p of poses)
        this.body.add(new Mesh(this.wedge, this.materials[0]));
      frame = true;
    }
    poses.forEach((p, i) => {
      const mesh = this.body.children[i] as Mesh;
      this.layout.makeBasis(p.x, p.y, p.z).setPosition(p.origin);
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(this.layout);
      mesh.matrixWorldNeedsUpdate = true;
      mesh.material = this.materials[active === i + 1 ? 2 : i % 2];
    });
    if (frame) this.fit(true);
    else this.draw();
  }
  // Following the center and framing the entire tail prevents intermediate
  // turns from sending the active joint outside the viewport.
  track() {
    const b = new Box3().setFromPoints(this.poses.flatMap(vertices));
    const target = b.getCenter(new Vector3()),
      delta = target.clone().sub(this.controls.target);
    this.camera.position.add(delta);
    this.controls.target.copy(target);
    this.fitSize = this.measure();
    this.resize();
  }
  fit(front = false) {
    if (!this.poses.length) return;
    const inverse = viewMatrix(
      this.angle,
      front ? this.view : frontView,
    ).transpose();
    const right = new Vector3(1, 0, 0).applyMatrix4(inverse);
    const up = new Vector3(0, 1, 0).applyMatrix4(inverse);
    const normal = new Vector3(0, 0, 1).applyMatrix4(inverse);
    const box = new Box3().setFromPoints(this.poses.flatMap(vertices)),
      target = box.getCenter(new Vector3());
    this.controls.target.copy(target);
    this.camera.up.copy(up);
    const direction = normal
      .addScaledVector(right, front ? 0 : 0.28)
      .addScaledVector(up, front ? 0 : 0.27)
      .normalize();
    this.camera.position.copy(target).addScaledVector(direction, 80);
    this.camera.zoom = 1;
    this.controls.update();
    this.fitSize = this.measure();
    this.resize();
  }
  jointView(joint: number) {
    const p = this.poses[joint - 1];
    if (!p) return;
    const target = hinge(p);
    this.controls.target.copy(target);
    this.camera.position.copy(target).addScaledVector(axis(p), 80);
    this.camera.up.copy(p.z);
    this.camera.zoom = 1;
    this.controls.update();
    this.fitSize = Math.max(4, this.measure() * 1.25);
    this.resize();
  }
  private measure() {
    this.camera.updateMatrixWorld();
    const right = new Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
    const up = new Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
    const points = this.poses
      .flatMap(vertices)
      .map((p) => p.sub(this.controls.target));
    const height = 2 * Math.max(...points.map((p) => Math.abs(p.dot(up))));
    const width = 2 * Math.max(...points.map((p) => Math.abs(p.dot(right))));
    const ratio =
      this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight);
    return Math.max(2, height, width / Math.max(0.15, ratio)) * 1.17;
  }
  resize() {
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    const size = this.poses.length
      ? Math.max(this.fitSize, this.measure())
      : this.fitSize;
    this.camera.top = size / 2;
    this.camera.bottom = -size / 2;
    this.camera.left = -((size * w) / h) / 2;
    this.camera.right = -this.camera.left;
    this.camera.updateProjectionMatrix();
    this.draw();
  }
  draw() {
    this.renderer.render(this.scene, this.camera);
  }
  dispose() {
    this.obs.disconnect();
    this.controls.dispose();
    this.wedge.dispose();
    for (const m of this.materials) m.dispose();
    this.renderer.dispose();
  }
}
