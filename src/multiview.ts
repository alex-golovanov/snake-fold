import { Matrix4, Vector3 } from "three";
import { validateMoves } from "./collision";
import { clicks, component, type Frame, orientations } from "./lattice";
import { chain, LENGTHS, type Move } from "./mechanism";
import { planUnfold, route } from "./unfold";

import { population, type SampledCell, wedgeSamples } from "./volume";

export type Point3 = [number, number, number];
export type Registration = { cell: Point3; axes: [number, number] };
export type Views = { front: string[]; side: string[]; top: string[] };
export type SolidCell = [number, number, number, number];
export type SolidTarget = {
  dimensions: Point3;
  views: Views;
  solid?: SolidCell[];
  interior?: SampledCell[];
};
export type ViewScores = { front: number; side: number; top: number };
export type SolidSolution = {
  scores: ViewScores;
  volumeIoU?: number;
  moves: Move[];
  registration: Registration;
  length: number;
};
export type SearchResult =
  | { status: "solved"; solution: SolidSolution; visited: number }
  | { status: "exhausted" | "budget" | "unrouted"; visited: number };
const full = 127;
const direction = (axis: number) =>
  new Vector3(component(axis, 1), component(axis, 2), component(axis, 3));
export function registrationMatrix(registration: Registration) {
  const [a, b] = registration.axes,
    x = direction(a),
    y = direction(b);
  return new Matrix4().makeBasis(x, y, x.clone().cross(y));
}
const axesOfViews = [
  [1, 2],
  [3, 2],
  [1, 3],
] as const;
function faceBits(frame: Frame, u: number, v: number) {
  const x = component(frame.x, u) + component(frame.y, u),
    y = component(frame.x, v) + component(frame.y, v);
  // A cut parallel to the viewing ray projects a triangle; an oblique cut
  // projects the entire square. Bits run bottom, right, top, left.
  if (!x || !y) return 15;
  return (y > 0 ? 1 : 4) | (x > 0 ? 8 : 2);
}
const footprints = orientations.map((f) =>
  axesOfViews.map(([u, v]) => faceBits(f, u, v)),
);
const cuts = new Map(
  orientations.map((frame, i) => [frame.cut, footprints[i]]),
);
cuts.set(full, [15, 15, 15]);
const wedgeMasks = new Map(orientations.map((f) => [f.cut, wedgeSamples(f)]));
wedgeMasks.set(full, (1n << 48n) - 1n);
const bitCount = Array.from(
  { length: 16 },
  (_, i) => i.toString(2).replaceAll("0", "").length,
);
const idOf = (x: number, y: number, z: number, [w, h]: Point3) =>
  (z * h + y) * w + x;
const validCuts = new Set(orientations.map((o) => o.cut));

function validate(target: SolidTarget) {
  const d = target?.dimensions;
  if (
    !Array.isArray(d) ||
    d.length !== 3 ||
    !d.every((v) => Number.isInteger(v) && v > 0 && v <= 48)
  )
    throw Error("Expected three registered dimensions in wedge units (1–48).");
  const [w, h, depth] = d;
  for (const [name, cols, rows] of [
    ["front", w, h],
    ["side", depth, h],
    ["top", w, depth],
  ] as const) {
    const raster = target.views?.[name];
    if (
      !Array.isArray(raster) ||
      raster.length !== rows ||
      !raster.every(
        (row) =>
          typeof row === "string" &&
          row.length === cols &&
          /^[0-9a-f]+$/i.test(row),
      )
    )
      throw Error("Invalid registered " + name + " view.");
  }
  if (
    target.solid !== undefined &&
    (!Array.isArray(target.solid) ||
      target.solid.some(
        (c) =>
          !Array.isArray(c) ||
          c.length !== 4 ||
          !c.every(Number.isInteger) ||
          c.slice(0, 3).some((v, i) => v < 0 || v >= d[i]) ||
          !(validCuts.has(c[3]) || c[3] === full),
      ))
  )
    throw Error("Invalid solid cell.");
}

function layout(dimensions: Point3) {
  const [w, h, d] = dimensions;
  return (x: number, y: number, z: number) => [
    (h - 1 - y) * w + x,
    w * h + (h - 1 - y) * d + z,
    w * h + h * d + (d - 1 - z) * w + x,
  ];
}

// Recover the occupied cells from the continuous playback mechanism, independent
// of search history. Each cell holds one cut prism or two complementary halves.
export function occupiedSolid(
  length: number,
  moves: Move[],
  reg: Registration,
): SolidCell[] {
  const turns = validateMoves(length, moves);
  const rotate = registrationMatrix(reg);
  const cells = new Map<string, SolidCell>();
  for (const p of chain(turns)) {
    const c = p.origin
      .clone()
      .addScaledVector(p.x, 0.5)
      .addScaledVector(p.y, 0.5)
      .sub(new Vector3(0.5, 0.5, 0))
      .applyMatrix4(rotate);
    const [x, y, z] = c.toArray().map((v, i) => Math.round(v) + reg.cell[i]);
    const n = p.x.clone().add(p.y).applyMatrix4(rotate);
    const cut = 9 * Math.round(n.x) + 3 * Math.round(n.y) + Math.round(n.z);
    const key = [x, y, z].join(",");
    const existing = cells.get(key);
    if (existing && existing[3] !== -cut)
      throw Error("Replayed wedges intersect.");
    cells.set(key, [x, y, z, existing ? full : cut]);
  }
  return [...cells.values()];
}
export function projections(dimensions: Point3, cells: SolidCell[]): Views {
  const [w, h, d] = dimensions;
  const ids = layout(dimensions),
    pixels = new Uint8Array(w * h + h * d + d * w);
  for (const [x, y, z, cut] of cells) {
    const bits = cuts.get(cut);
    if (!bits) throw Error("Invalid wedge cut.");
    ids(x, y, z).forEach((id, i) => {
      pixels[id] |= bits[i];
    });
  }
  let offset = 0;
  function rows(width: number, height: number) {
    return Array.from({ length: height }, () => {
      const row = Array.from(pixels.subarray(offset, offset + width), (v) =>
        v.toString(16),
      ).join("");
      offset += width;
      return row;
    });
  }
  return { front: rows(w, h), side: rows(d, h), top: rows(w, d) };
}
export function compareViews(target: Views, actual: Views): ViewScores {
  function overlap(a: string[], b: string[]) {
    const aa = a.join(""),
      bb = b.join("");
    let hit = 0,
      union = 0;
    for (let i = 0; i < aa.length; i++) {
      const u = parseInt(aa[i], 16),
        v = parseInt(bb[i], 16);
      hit += bitCount[u & v];
      union += bitCount[u | v];
    }
    return hit / (union || 1);
  }
  return {
    front: overlap(target.front, actual.front),
    side: overlap(target.side, actual.side),
    top: overlap(target.top, actual.top),
  };
}
type Placement = {
  cell: number;
  location: Point3;
  frame: Frame;
  ids: number[];
  bits: number[];
  inside: number;
  next: (Placement | undefined)[];
};
// Every branch places the next real wedge in a single world coordinate frame.
// Violating even one registered projection eliminates the branch immediately.
export function solveViews(
  target: SolidTarget,
  length: number,
  budget = 200_000,
  minViewIoU = 1,
): SearchResult {
  validate(target);
  if (
    !LENGTHS.some((n) => n === length) ||
    !Number.isSafeInteger(budget) ||
    budget < 1
  )
    throw Error("Invalid length or search budget.");
  if (!Number.isFinite(minViewIoU) || minViewIoU <= 0 || minViewIoU > 1)
    throw Error("Expected a minimum per-view IoU in (0,1].");
  const { dimensions, views } = target,
    [w, h, d] = dimensions;
  const want = Uint8Array.from(
    (views.front.join("") + views.side.join("") + views.top.join("")).split(""),
    (v) => parseInt(v, 16),
  );
  const goal = want.reduce((sum, v) => sum + bitCount[v], 0);
  const area = [views.front, views.side, views.top].map((rows) =>
    rows
      .join("")
      .split("")
      .reduce((s, v) => s + bitCount[parseInt(v, 16)], 0),
  );
  if (
    !goal ||
    area.includes(0) ||
    goal * minViewIoU > length * 10 ||
    area.some((a) => a * minViewIoU > 4 * length)
  )
    return { status: "exhausted", visited: 0 };
  const counts = new Uint8Array(want.length),
    occupied = new Int8Array(w * h * d);
  const interior = new Map<number, bigint>();
  let volumeSize = 0;
  if (target.interior !== undefined) {
    if (!Array.isArray(target.interior)) throw Error("Invalid volume samples.");
    for (const sample of target.interior) {
      if (!Array.isArray(sample) || sample.length !== 4)
        throw Error("Invalid volume sample.");
      const [x, y, z, hex] = sample;
      if (
        [x, y, z].some(
          (v, i) => !Number.isInteger(v) || v < 0 || v >= dimensions[i],
        ) ||
        typeof hex !== "string" ||
        !/^[0-9a-f]{1,12}$/i.test(hex)
      )
        throw Error("Invalid volume sample.");
      const id = idOf(x, y, z, dimensions);
      if (interior.has(id)) throw Error("Duplicate volume sample.");
      const bits = BigInt("0x" + hex);
      interior.set(id, bits);
      volumeSize += population(bits);
    }
  }
  const chainVolume = length * 24;
  const volumeMinimum = target.interior
    ? Math.ceil(
        (minViewIoU * (volumeSize + chainVolume)) / (1 + minViewIoU) - 1e-10,
      )
    : 0;
  if (volumeMinimum > Math.min(volumeSize, chainVolume))
    return { status: "exhausted", visited: 0 };
  const inside = (id: number, cut: number) =>
    population((interior.get(id) ?? 0n) & (wedgeMasks.get(cut) ?? 0n));
  const wantedCells = target.solid ? new Int8Array(w * h * d) : null;
  if (wantedCells) {
    let required = 0;
    for (const [x, y, z, cut] of target.solid ?? []) {
      const id = idOf(x, y, z, dimensions);
      if (wantedCells[id]) throw Error("Duplicate target cell.");
      wantedCells[id] = cut;
      required += cut === full ? 2 : 1;
    }
    if (required !== length) return { status: "exhausted", visited: 0 };
  }
  if (
    minViewIoU < 1 &&
    w * h * d * 24 > Math.min(200_000, Math.max(24_000, budget))
  )
    return { status: "budget", visited: 0 };
  const ids = layout(dimensions);
  const places = new Map<number, Placement>();
  const nextFrames = new Map(
    orientations.map((f) => [f, f.next.map((to) => orientations.indexOf(to))]),
  );
  for (let z = 0; z < d; z++)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const cell = idOf(x, y, z, dimensions),
          indices = ids(x, y, z);
        if (minViewIoU === 1 && indices.some((i) => want[i] === 0)) continue;
        for (const [fi, frame] of orientations.entries()) {
          const bits = footprints[fi];
          if (
            wantedCells &&
            wantedCells[cell] !== full &&
            wantedCells[cell] !== frame.cut
          )
            continue;
          if (
            bits.some(
              (v, i) =>
                area[i] / (area[i] + bitCount[v & ~want[indices[i]]]) <
                minViewIoU,
            )
          )
            continue;
          const volumeHit = target.interior ? inside(cell, frame.cut) : 0;
          if (volumeHit + chainVolume - 24 < volumeMinimum) continue;
          places.set(cell * 24 + fi, {
            inside: volumeHit,
            cell,
            location: [x, y, z],
            frame,
            ids: indices,
            bits,
            next: [],
          });
        }
      }
  const reachable = new Uint8Array(want.length);
  for (const p of places.values()) {
    p.ids.forEach((v, i) => {
      reachable[v] |= p.bits[i];
    });
    const [x, y, z] = p.location.map((v, i) => v - component(p.frame.y, i + 1));
    if (x < 0 || x >= w || y < 0 || y >= h || z < 0 || z >= d) continue;
    const dest = idOf(x, y, z, dimensions);
    p.next = (nextFrames.get(p.frame) ?? []).map((i) =>
      places.get(dest * 24 + i),
    );
  }
  if (minViewIoU === 1 && reachable.some((v, i) => v !== want[i]))
    return { status: "exhausted", visited: 0 };
  const starts = [...places.values()];
  // A physical tip often has few compatible predecessors. Try those first.
  const inbound = new Map<Placement, number>();
  for (const p of starts)
    for (const to of p.next)
      if (to) inbound.set(to, (inbound.get(to) ?? 0) + 1);
  starts.sort((a, b) => (inbound.get(a) ?? 0) - (inbound.get(b) ?? 0));
  const turns: number[] = [],
    failedRoutes = new Set<string>();
  let visited = 0,
    solution: SolidSolution | undefined;
  const hits = [0, 0, 0],
    spill = [0, 0, 0];
  const newCoverage = (p: Placement) =>
    p.ids.reduce(
      (s, id, i) =>
        s +
        bitCount[p.bits[i] & ~counts[id] & want[id]] -
        2 * bitCount[p.bits[i] & ~counts[id] & ~want[id]],
      0,
    );
  function accept(turns: number[], start: Placement) {
    const key = turns.join(",");
    if (!failedRoutes.has(key)) {
      const moves = route(turns, length) ?? planUnfold(turns, length * 6);
      if (moves) {
        const registration: Registration = {
          cell: start.location,
          axes: [start.frame.x, start.frame.y],
        };
        try {
          const replay = occupiedSolid(length, moves, registration);
          if (
            replay.every(
              ([x, y, z, cut]) =>
                x >= 0 &&
                x < w &&
                y >= 0 &&
                y < h &&
                z >= 0 &&
                z < d &&
                (!wantedCells ||
                  wantedCells[idOf(x, y, z, dimensions)] === cut),
            )
          ) {
            const actual = projections(dimensions, replay);
            const scores = compareViews(views, actual);
            const volumeHit = replay.reduce(
              (sum, [x, y, z, cut]) =>
                sum + inside(idOf(x, y, z, dimensions), cut),
              0,
            );
            if (
              Object.values(scores).every((v) => v >= minViewIoU) &&
              volumeHit >= volumeMinimum
            )
              solution = {
                length,
                moves,
                registration,
                scores,
                ...(target.interior && {
                  volumeIoU: volumeHit / (volumeSize + chainVolume - volumeHit),
                }),
              };
          }
        } catch {
          /* A candidate must clear the forward playback check as well. */
        }
      }
      if (!solution) failedRoutes.add(key);
    }
  }
  function visit(
    p: Placement,
    start: Placement,
    priorVolumeHits: number,
  ): void {
    if (visited >= budget || solution) return;
    const previous = occupied[p.cell];
    if (previous && previous !== -p.frame.cut) return;
    visited++;
    occupied[p.cell] = previous ? full : p.frame.cut;
    const before = p.ids.map((id) => counts[id]);
    for (let i = 0; i < 3; i++) {
      const id = p.ids[i],
        added = p.bits[i] & ~before[i];
      hits[i] += bitCount[added & want[id]];
      spill[i] += bitCount[added & ~want[id]];
      counts[id] |= p.bits[i];
    }
    const remaining = length - turns.length - 1;
    const volumeHits = priorVolumeHits + p.inside;
    const possible =
      volumeHits + 24 * remaining >= volumeMinimum &&
      area.every(
        (size, i) =>
          Math.min(size, hits[i] + 4 * remaining) / (size + spill[i]) >=
          minViewIoU,
      );
    if (remaining === 0 && possible) {
      accept(turns, start);
    } else if (
      remaining > 0 &&
      possible &&
      area.reduce(
        (s, a, i) =>
          s + Math.max(0, Math.ceil(minViewIoU * (a + spill[i])) - hits[i]),
        0,
      ) <=
        remaining * 10
    ) {
      // A prism contributes at most two full squares and one half-square.
      const options = p.next
        .flatMap((next, i) =>
          next
            ? [
                {
                  next,
                  turn: clicks[i],
                  gain: newCoverage(next) + next.inside / 3,
                },
              ]
            : [],
        )
        .sort((a, b) => b.gain - a.gain);
      for (const { next, turn } of options) {
        turns.push(turn);
        visit(next, start, volumeHits);
        turns.pop();
        if (solution || visited >= budget || failedRoutes.size >= 64) break;
      }
    }
    occupied[p.cell] = previous;
    p.ids.forEach((id, i) => {
      const added = p.bits[i] & ~before[i];
      hits[i] -= bitCount[added & want[id]];
      spill[i] -= bitCount[added & ~want[id]];
      counts[id] = before[i];
    });
  }
  // Noisy observations permit many locally admissible wedges. Spend part of
  // the budget exploring different starting tips before depth-first search.
  if (minViewIoU < 1) {
    const limit = Math.floor(budget * 0.55);
    type Partial = {
      tip: Placement;
      start: Placement;
      cuts: Int8Array;
      seen: Uint8Array;
      turns: number[];
      hits: number[];
      spill: number[];
      volumeHits: number;
    };
    type Extension = {
      tip: Placement;
      parent: Partial | null;
      turn: number;
      hits: number[];
      spill: number[];
      quality: number;
      volumeHits: number;
    };
    let beam: Partial[] = [];
    for (let depth = 1; depth <= length; depth++) {
      const options: Extension[] = [];
      function extend(tip: Placement, parent: Partial | null, turn: number) {
        if (visited >= limit) return;
        visited++;
        const previous = parent?.cuts[tip.cell] ?? 0;
        if (previous && previous !== -tip.frame.cut) return;
        const volumeHits = (parent?.volumeHits ?? 0) + tip.inside;
        if (volumeHits + 24 * (length - depth) < volumeMinimum) return;
        const hits = [0, 0, 0],
          spill = [0, 0, 0],
          ratios = [];
        for (let i = 0; i < 3; i++) {
          const id = tip.ids[i],
            addition = tip.bits[i] & ~(parent?.seen[id] ?? 0);
          hits[i] = (parent?.hits[i] ?? 0) + bitCount[addition & want[id]];
          spill[i] = (parent?.spill[i] ?? 0) + bitCount[addition & ~want[id]];
          const needed = minViewIoU * (area[i] + spill[i]);
          if (needed > Math.min(area[i], hits[i] + 4 * (length - depth)))
            return;
          ratios.push((hits[i] - 1.7 * spill[i]) / area[i]);
        }
        const quality =
          volumeHits / chainVolume +
          0.55 * Math.min(...ratios) +
          (0.45 * ratios.reduce((a, b) => a + b)) / 3;
        options.push({ tip, parent, turn, hits, spill, quality, volumeHits });
      }
      if (depth === 1) for (const p of starts) extend(p, null, 0);
      else
        for (const parent of beam)
          parent.tip.next.forEach((tip, i) => {
            if (tip) extend(tip, parent, clicks[i]);
          });
      beam = [];
      const crowd = new Map<Placement, number>();
      for (const option of options.sort((a, b) => b.quality - a.quality)) {
        const { tip, parent, turn } = option,
          perTip = crowd.get(tip) ?? 0;
        if (perTip >= 3) continue;
        crowd.set(tip, perTip + 1);
        const start = parent?.start ?? tip;
        const turns = parent ? [...parent.turns, turn] : [];
        if (depth === length) {
          accept(turns, start);
          if (solution || failedRoutes.size >= 64) break;
        } else {
          const cuts = parent?.cuts.slice() ?? new Int8Array(occupied.length);
          cuts[tip.cell] = cuts[tip.cell] ? full : tip.frame.cut;
          const seen = parent?.seen.slice() ?? new Uint8Array(want.length);
          tip.ids.forEach((id, i) => {
            seen[id] |= tip.bits[i];
          });
          beam.push({
            tip,
            start,
            turns,
            cuts,
            seen,
            hits: option.hits,
            spill: option.spill,
            volumeHits: option.volumeHits,
          });
          if (beam.length >= 240) break;
        }
      }
      if (!beam.length || visited >= limit) break;
    }
  }
  for (const start of starts) {
    visit(start, start, 0);
    if (solution || visited >= budget || failedRoutes.size >= 64) break;
  }
  return solution
    ? { status: "solved", solution, visited }
    : {
        status:
          visited >= budget || failedRoutes.size >= 64
            ? "budget"
            : failedRoutes.size
              ? "unrouted"
              : "exhausted",
        visited,
      };
}
