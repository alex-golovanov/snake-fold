import {
  Box3,
  BufferGeometry,
  EdgesGeometry,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  OrthographicCamera,
  type Quaternion,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { base, type Pose, triangles, vertices } from "../src/mechanism";

export type Layer = "fold" | "mesh" | "overlay";
export function meshComparison(
  canvas: HTMLCanvasElement,
  length: number,
  transform: number[],
  boundsData: { min: number[]; max: number[] },
  redraw: () => void,
  status: (text: string) => void,
) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0, 0);
  const scene = new Scene(),
    camera = new OrthographicCamera(-1, 1, 1, -1, 0.01, 100);
  camera.position.z = 30;
  scene.add(new HemisphereLight(0xfffaf0, 0x82948b, 2.1));
  const orbit = new Group(),
    world = new Group(),
    chain = new Group(),
    scan = new Group();
  scene.add(orbit);
  orbit.add(world);
  world.add(chain, scan);
  const nativeBounds = new Box3(
    new Vector3(...boundsData.min),
    new Vector3(...boundsData.max),
  );
  const registration = new Matrix4().fromArray(transform);
  chain.matrixAutoUpdate = false;
  chain.matrix.copy(registration);
  const geo = new BufferGeometry();
  geo.setAttribute(
    "position",
    new Float32BufferAttribute(
      vertices(base()).flatMap((p) => p.toArray()),
      3,
    ),
  );
  geo.setIndex(triangles);
  const flat = geo.toNonIndexed();
  flat.computeVertexNormals();
  const edges = new EdgesGeometry(geo);
  const materials = [0x4ab79d, 0xf0f0d7, 0xf3b250].map(
    (color) => new MeshLambertMaterial({ color }),
  );
  const wire = new LineBasicMaterial({ color: 0x233d38 });
  const wedges = Array.from({ length }, (_, i) => {
    const mesh = new Mesh(flat, materials[i % 2]);
    mesh.add(new LineSegments(edges, wire));
    mesh.matrixAutoUpdate = false;
    chain.add(mesh);
    return mesh;
  });
  const shell = new MeshBasicMaterial({
    color: 0xff9f4f,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  let pending = false,
    loaded = false;
  const original = new Map<Mesh, Mesh["material"]>();

  let attempted = -1;
  function load(attempt: number) {
    if (pending || loaded || attempted === attempt) return;
    attempted = attempt;
    pending = true;
    status("Loading the SAM mesh…");
    new GLTFLoader().load(
      "./cobra-sam-v1.glb",
      (gltf) => {
        gltf.scene.traverse((obj) => {
          if (obj instanceof Mesh) {
            original.set(
              obj,
              new MeshBasicMaterial({
                vertexColors: obj.geometry.hasAttribute("color"),
              }),
            );
          }
        });
        scan.add(gltf.scene);
        loaded = true;
        pending = false;
        status("");
        redraw();
      },
      undefined,
      () => {
        pending = false;
        status("Mesh unavailable. Select SAM mesh again to retry.");
      },
    );
  }
  return (
    poses: Pose[],
    q: Quaternion,
    active: number,
    layer: Layer,
    finished: boolean,
    attempt: number,
    zoom: number,
  ) => {
    if (layer !== "fold") load(attempt);
    chain.visible = layer !== "mesh";
    scan.visible = layer !== "fold" && loaded;
    for (const [mesh, material] of original)
      mesh.material = layer === "overlay" ? shell : material;
    const bounds = new Box3();
    poses.forEach((p, i) => {
      const wedge = wedges[i];
      wedge.matrix.makeBasis(p.x, p.y, p.z).setPosition(p.origin);
      wedge.matrixWorldNeedsUpdate = true;
      wedge.material = materials[active === i + 1 ? 2 : i % 2];
      for (const v of vertices(p))
        bounds.expandByPoint(v.applyMatrix4(registration));
    });
    // The target and the completed fold share a fixed physical frame on every
    // layer. Expand the frame for the long unfolding chain during playback.
    if (finished) bounds.union(nativeBounds);

    world.position.copy(bounds.getCenter(new Vector3())).negate();
    orbit.quaternion.copy(q);
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio, 2);
    if (
      canvas.width !== Math.floor(w * ratio) ||
      canvas.height !== Math.floor(h * ratio)
    ) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
    }
    const size = bounds.getSize(new Vector3());
    const half = Math.max(size.y, size.x, size.z) * 0.73;
    const aspect = w / h;
    camera.left = -half * Math.max(1, aspect);
    camera.right = -camera.left;
    camera.top = half * Math.max(1, 1 / aspect);
    camera.bottom = -camera.top;
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };
}
