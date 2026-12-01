import { type Mask, SIZE } from "./mask";

// Face-adjacent unit cells contain the bounding cubes of the wedges.
// A wedge fills exactly the half on the inner side of its hypotenuse.
type Axis = number; // signed 1, 2, 3 for x, y, z
type Frame = {
  x: Axis;
  y: Axis;
  z: Axis;
  cut: number;
  footprint: number;
  next: Frame[];
};
const component = (a: Axis, k: number) =>
  Math.abs(a) === k ? Math.sign(a) : 0;
const cross = (x: Axis, y: Axis) =>
  Math.sign(x * y) *
  ((Math.abs(x) % 3) + 1 === Math.abs(y) ? 1 : -1) *
  (6 - Math.abs(x) - Math.abs(y));
const frames = new Map<number, Frame>();
const frameKey = (x: Axis, y: Axis) => x * 8 + y;
const axes = [1, -1, 2, -2, 3, -3];
const clicks = [0, 1, -1, 2];
for (const x of axes)
  for (const y of axes) {
    if (Math.abs(x) === Math.abs(y)) continue;
    const z = cross(x, y),
      nx = component(x, 1) + component(y, 1),
      ny = component(x, 2) + component(y, 2),
      nz = component(x, 3) + component(y, 3);
    const footprint =
      Math.abs(z) !== 3
        ? 15
        : Number(ny > 0) +
          2 * Number(nx < 0) +
          4 * Number(ny < 0) +
          8 * Number(nx > 0);
    frames.set(frameKey(x, y), {
      x,
      y,
      z,
      cut: nx * 9 + ny * 3 + nz,
      footprint,
      next: [],
    });
  }
function frameFor(x: Axis, y: Axis): Frame {
  const frame = frames.get(frameKey(x, y));
  if (!frame) throw Error("Invalid wedge orientation.");
  return frame;
}
for (const f of frames.values())
  f.next = [-f.x, -f.z, f.z, f.x].map((y) => frameFor(-f.y, y));

// Travel through foreground pixels to identify two distant extremities.
// Percentiles along that route give the beam a schedule: a narrow neck
// consumes fewer wedges than a broad body at the same path length.
function traverse(mask: Mask, start: number) {
  const distances = new Int16Array(mask.length).fill(-1),
    q = [start];
  distances[start] = 0;
  let far = start;
  for (let head = 0; head < q.length; head++) {
    const p = q[head],
      x = p % SIZE,
      y = Math.floor(p / SIZE);
    for (const [dx, dy] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ]) {
      const u = x + dx,
        v = y + dy;
      if (u < 0 || u >= SIZE || v < 0 || v >= SIZE) continue;
      const i = v * SIZE + u;
      if (!mask[i] || distances[i] >= 0) continue;
      distances[i] = distances[p] + 1;
      q.push(i);
      if (distances[i] > distances[far]) far = i;
    }
  }
  const ends = Array.from(q).filter((i) => distances[i] === distances[far]);
  const avg = ends.reduce((a, i) => a + (i % SIZE), 0) / ends.length;
  far = ends.reduce((a, b) =>
    Math.abs((b % SIZE) - avg) < Math.abs((a % SIZE) - avg) ? b : a,
  );
  const hist = new Uint16Array(distances[far] + 1);
  for (const i of q) hist[distances[i]]++;
  let count = 0;
  const percent = Float32Array.from(hist, (v) => {
    const m = (count + v / 2) / q.length;
    count += v;
    return m;
  });
  return {
    pixels: q,
    far,
    progress: Float32Array.from(distances, (d) => (d < 0 ? -1 : percent[d])),
  };
}
type Patch = { gain: number[]; progress: number };
type State = {
  x: number;
  y: number;
  z: number;
  frame: Frame;
  prev: State | null;
  turn: number;
  screen: Uint8Array;
  total: number;
  rank: number;
  angle: number;
  cell: number;
  depthCost: number;
};
export type SpatialCandidate = {
  turns: number[];
  angle: number;
  score: number;
};
function occupied(st: State, cell: number, cut: number) {
  for (let s: State | null = st; s; s = s.prev)
    if (s.cell === cell && s.frame.cut !== -cut) return true;
  return false;
}
function sweep(
  mask: Mask,
  progress: Float32Array,
  tip: number,
  n: number,
  roll: number,
  scale: number,
  shiftX: number,
  shiftY: number,
  minDepth: number,
  maxDepth: number,
): SpatialCandidate[] {
  const c = Math.cos(roll),
    s = Math.sin(roll),
    r = Math.ceil(SIZE / scale) + 4,
    side = 2 * r + 1;
  const key = (x: number, y: number) => (y + r) * side + x + r;
  // Quadrants run from the bottom edge around the cell counterclockwise.
  const sides = [
    [0, -0.5],
    [0.5, 0],
    [0, 0.5],
    [-0.5, 0],
  ];
  const patches = new Map<number, Patch>();
  function patch(x: number, y: number) {
    const id = key(x, y);
    let p = patches.get(id);
    if (p) return p;
    const quadrants: number[] = [];
    let totalProgress = 0,
      count = 0;
    for (const [a, b] of sides) {
      let hits = 0,
        steps = 0;
      for (const depth of [0.35, 0.68, 0.91])
        for (const offset of [-0.6, 0, 0.6]) {
          const u = x + shiftX + (a - offset * b) * depth,
            v = y + shiftY + (b + offset * a) * depth;
          const col = Math.floor(SIZE / 2 + scale * (c * u - s * v)),
            row = Math.floor(SIZE / 2 - scale * (s * u + c * v));
          if (col >= 0 && col < SIZE && row >= 0 && row < SIZE) {
            const j = row * SIZE + col;
            if (mask[j]) {
              hits++;
              if (progress[j] >= 0) {
                totalProgress += progress[j];
                count++;
              }
            }
          }
          steps++;
        }
      quadrants.push((2.4 * hits) / steps - 1.25);
    }
    const gain = Array.from({ length: 16 }, (_, bits) =>
      quadrants.reduce((a, g, i) => a + (bits & (1 << i) ? g : 0), 0),
    );
    p = { gain, progress: count ? totalProgress / count : -1 };
    patches.set(id, p);
    return p;
  }
  const u = ((tip % SIZE) + 0.5 - SIZE / 2) / scale,
    v = (SIZE / 2 - Math.floor(tip / SIZE) - 0.5) / scale;
  const xStart = Math.round(c * u + s * v - shiftX),
    yStart = Math.round(-s * u + c * v - shiftY);
  let beam: State[] = [];
  for (let x = xStart - 1; x <= xStart + 1; x++)
    for (let y = yStart - 1; y <= yStart + 1; y++)
      for (let rot = 0; rot < 4; rot++) {
        const f = frameFor([1, 2, -1, -2][rot], [2, -1, -2, 1][rot]);
        const p = patch(x, y),
          id = key(x, y);
        if (p.progress < 0 || p.progress > 0.23) continue;
        const screen = new Uint8Array(side * side);
        screen[id] = f.footprint;
        beam.push({
          x,
          y,
          z: 0,
          frame: f,
          prev: null,
          turn: 0,
          screen,
          total: p.gain[f.footprint],
          rank: 0,
          angle: roll + (rot * Math.PI) / 2,
          cell: id * 9,
          depthCost: 0,
        });
      }
  for (let i = 1; i < n; i++) {
    const next: State[] = [];
    for (const parent of beam) {
      const f = parent.frame,
        x = parent.x - component(f.y, 1),
        y = parent.y - component(f.y, 2),
        z = parent.z - component(f.y, 3);
      if (z < minDepth || z > maxDepth || Math.abs(x) > r || Math.abs(y) > r)
        continue;
      const id = key(x, y),
        cell = id * 9 + z,
        p = patch(x, y);
      for (let k = 0; k < 4; k++) {
        const frame = f.next[k];
        if (occupied(parent, cell, frame.cut)) continue;
        const before = parent.screen[id],
          added = frame.footprint & ~before;
        const gain = p.gain[added],
          depthCost = parent.depthCost + Math.abs(z) * 0.05;
        // A chain should advance along the subject, rather than spending all
        // its pieces filling the easiest local patch.
        const mismatch =
          p.progress < 0 ? 0.45 : Math.abs(p.progress - i / (n - 1));
        const total = parent.total + gain - 0.32 * mismatch - (k ? 0.014 : 0);
        const rank = total - 5 * mismatch - depthCost - Math.abs(z) * 0.18;
        next.push({
          x,
          y,
          z,
          frame,
          prev: parent,
          turn: clicks[k],
          screen: parent.screen,
          total,
          rank,
          angle: parent.angle,
          cell,
          depthCost,
        });
      }
    }
    next.sort((a, b) => b.rank - a.rank);
    beam = [];
    const crowd = new Map<number, number>();
    for (const st of next) {
      const id = key(st.x, st.y),
        k =
          (st.cell * 64 + frameKey(st.frame.x, st.frame.y)) * 16 +
          (st.screen[id] | st.frame.footprint);
      const visits = crowd.get(k) ?? 0;
      if (visits >= 2) continue;
      crowd.set(k, visits + 1);
      st.screen = st.screen.slice();
      st.screen[id] |= st.frame.footprint;
      beam.push(st);
      if (beam.length === 60) break;
    }
    if (!beam.length) return [];
  }
  return beam.slice(0, 12).map((st) => {
    const turns = [];
    for (let p: State | null = st; p?.prev; p = p.prev) turns.push(p.turn);
    return { turns: turns.reverse(), angle: st.angle, score: st.rank };
  });
}
export function spatialCandidates(mask: Mask, n: number) {
  const first = mask.indexOf(1);
  if (first < 0) return [];
  // A stray pixel on a photo should not anchor every beam to a speck.
  const visited = new Uint8Array(mask.length);
  let largest = traverse(mask, first);
  for (const p of largest.pixels) visited[p] = 1;
  for (let i = first + 1; i < mask.length; i++)
    if (mask[i] && !visited[i]) {
      const part = traverse(mask, i);
      for (const p of part.pixels) visited[p] = 1;
      if (part.pixels.length > largest.pixels.length) largest = part;
    }
  const a = largest.far,
    b = traverse(mask, a).far;
  const count = mask.reduce((s, v) => s + v, 0);
  const out: SpatialCandidate[] = [];
  for (const tip of [a, b]) {
    const { progress } = traverse(mask, tip);
    for (const roll of [
      0,
      Math.PI / 24,
      Math.PI / 12,
      Math.PI / 6,
      Math.PI / 4,
      (7 * Math.PI) / 24,
      Math.PI / 3,
      (5 * Math.PI) / 12,
    ])
      for (const zoom of [0.68, 0.78, 0.9, 1, 1.12, 1.26, 1.42]) {
        for (const [shiftX, shiftY, minDepth, maxDepth] of [
          [0, 0, -2, 2],
          [0, 0, 0, 1],
          [0.5, 0.5, 0, 1],
          [0.25, 0.25, 0, 2],
          [0.5, 0, 0, 1],
          [0, 0.5, -1, 1],
        ])
          out.push(
            ...sweep(
              mask,
              progress,
              tip,
              n,
              roll,
              Math.max(1.5, Math.sqrt(count / (0.64 * n)) * zoom),
              shiftX,
              shiftY,
              minDepth,
              maxDepth,
            ),
          );
      }
  }
  return out;
}

// A small, reusable rasterizer for local search. Unit-cell occupancy rejects
// intersecting solids, while a second grid ORs the visible half-cell triangles.
export function makeRater(mask: Mask, n: number, step = 2) {
  const side = 2 * n + 5,
    offset = n + 2;
  const filled = new Int8Array(side ** 3),
    screen = new Uint8Array(side ** 2),
    clear = new Int32Array(n);
  const c0 = frameFor(1, 2);
  const patches = new Uint16Array(16);
  for (let y = 1; y < SIZE; y += step)
    for (let x = 1; x < SIZE; x += step)
      if (mask[y * SIZE + x]) patches[(y >> 4) * 4 + (x >> 4)]++;
  const weights = Float32Array.from(patches, (m) =>
    m ? 1 + 2 / Math.sqrt(m) : 1,
  );
  let touched = 0;
  return (turns: number[], angle: number) => {
    for (let i = 0; i < touched; i++) filled[clear[i]] = 0;
    touched = 0;
    screen.fill(0);
    const c = Math.cos(angle),
      s = Math.sin(angle);
    let frame = c0,
      x = 0,
      y = 0,
      z = 0;
    let left = Infinity,
      right = -Infinity,
      bottom = Infinity,
      top = -Infinity;
    for (let i = 0; i < n; i++) {
      const id = (y + offset) * side + x + offset,
        cell = id * side + z + offset;
      if (filled[cell] !== 0 && filled[cell] !== -frame.cut) return 0;
      filled[cell] = filled[cell] === 0 ? frame.cut : 99;
      clear[touched++] = cell;
      const bits = frame.footprint,
        old = screen[id];
      screen[id] |= bits;
      if (old !== screen[id]) {
        const nx = component(frame.x, 1) + component(frame.y, 1),
          ny = component(frame.x, 2) + component(frame.y, 2);
        for (const a of [-0.5, 0.5])
          for (const b of [-0.5, 0.5]) {
            if (bits !== 15 && a * nx + b * ny > 0) continue;
            const u = c * (x + a) - s * (y + b),
              v = s * (x + a) + c * (y + b);
            left = Math.min(left, u);
            right = Math.max(right, u);
            bottom = Math.min(bottom, v);
            top = Math.max(top, v);
          }
      }
      if (i < n - 1) {
        x -= component(frame.y, 1);
        y -= component(frame.y, 2);
        z -= component(frame.y, 3);
        frame = frame.next[turns[i] === -1 ? 2 : turns[i] === 2 ? 3 : turns[i]];
      }
    }
    const scale = Math.max(right - left, top - bottom) / (SIZE - 4),
      mx = (left + right) / 2,
      my = (bottom + top) / 2;
    let hit = 0,
      union = 0;
    for (let j = 1; j < SIZE; j += step) {
      const v = my - (j + 0.5 - SIZE / 2) * scale;
      for (let i = 1; i < SIZE; i += step) {
        const u = mx + (i + 0.5 - SIZE / 2) * scale,
          fx = c * u + s * v,
          fy = -s * u + c * v,
          ix = Math.floor(fx + 0.5),
          iy = Math.floor(fy + 0.5);
        const dx = fx - ix,
          dy = fy - iy,
          bits = screen[(iy + offset) * side + ix + offset];
        const bit =
          Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 8) : dy > 0 ? 4 : 1;
        const inside = Boolean(bits & bit),
          target = Boolean(mask[j * SIZE + i]);
        const weight = weights[(j >> 4) * 4 + (i >> 4)];
        if (inside || target) union += weight;
        if (inside && target) hit += weight;
      }
    }
    return hit / (union || 1);
  };
}
const turnIndex = (t: number) => (t === -1 ? 2 : t === 2 ? 3 : t);
const windows = new Map<string, number[][]>();
export function alternatives(block: number[]) {
  const key = block.join(",");
  const cached = windows.get(key);
  if (cached) return cached;
  const base = frameFor(1, 2);
  const end = block.reduce((f, t) => f.next[turnIndex(t)], base);
  const table: number[][] = [];
  const path: number[] = [];
  function walk(f: Frame) {
    if (path.length === block.length) {
      if (f === end) table.push(path.slice());
      return;
    }
    for (let i = 0; i < 4; i++) {
      path.push(clicks[i]);
      walk(f.next[i]);
      path.pop();
    }
  }
  walk(base);
  windows.set(key, table);
  return table;
}
export function tuneSpatial(mask: Mask, n: number, seeds: SpatialCandidate[]) {
  const rate = makeRater(mask, n),
    seen = new Set<string>();
  let seed = 73231;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const all = seeds
    .map((f) => ({ ...f, score: rate(f.turns, f.angle) }))
    .sort((a, b) => b.score - a.score);
  const finalists: SpatialCandidate[] = [];
  for (let family = 0; family < 6; family++) {
    let beam = all.filter((_, i) => i % 6 === family).slice(0, 12);
    for (let round = 0; round < 24; round++) {
      const next = [...beam];
      for (const parent of beam)
        for (let trial = 0; trial < 20; trial++) {
          const t = parent.turns.slice();
          let angle = parent.angle;
          const p = Math.floor(random() * t.length);
          if (trial < 2) angle += (Math.PI / 36) * (trial ? 1 : -1);
          else if (trial < 9) t[p] = clicks[Math.floor(random() * 4)];
          else {
            const width = 3 + Math.floor(random() * 3),
              start = Math.min(p, t.length - width);
            const opts = alternatives(t.slice(start, start + width));
            t.splice(start, width, ...opts[Math.floor(random() * opts.length)]);
          }
          angle =
            ((((Math.round((angle * 36) / Math.PI) % 72) + 72) % 72) *
              Math.PI) /
            36;
          const key = `${t.join(",")}@${angle}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const score = rate(t, angle);
          if (score > 0) next.push({ turns: t, angle, score });
        }
      next.sort((a, b) => b.score - a.score);
      beam = [];
      const unique = new Set<string>();
      for (const opt of next) {
        const key = opt.turns.join(",");
        if (unique.has(key)) continue;
        unique.add(key);
        beam.push(opt);
        if (beam.length === 12) break;
      }
      if (round % 4 === 3) finalists.push(...beam.slice(0, 5));
    }
  }
  return finalists;
}
