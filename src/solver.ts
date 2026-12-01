import { blockedPair, validateMoves } from "./collision";
import { iou, type Mask, SIZE } from "./mask";
import { chain, LENGTHS, type Move } from "./mechanism";
import { silhouette, type View } from "./projection";
import { refine } from "./refine";
import { fitSpatial } from "./spatial-fit";
import { planUnfold } from "./unfold";

export type Figure = {
  length: number;
  moves: Move[];
  angle: number;
  view?: View;
  score: number;
};
type Tile = {
  x: number;
  y: number;
  dx: number;
  dy: number;
  ex: number;
  ey: number;
};
type State = {
  tile: Tile;
  occupied: Map<number, number>;
  turns: string;
  quality: number;
  angle: number;
  distances: Float32Array;
  rank: number;
};
const key = (x: number, y: number) => (x + 128) * 257 + y + 128;
// Four half-cell triangles, identified by their right-angle corner. Only the
// diagonally opposite one can share the same grid square without overlap.
function cell(t: Tile) {
  const x = t.x + Math.min(0, t.dx, t.ex),
    y = t.y + Math.min(0, t.dy, t.ey);
  return [key(x, y), t.x - x + 2 * (t.y - y)];
}
function attachTile(t: Tile, fold: boolean): Tile {
  return {
    x: t.x + (fold ? 0 : t.dx),
    y: t.y + (fold ? 0 : t.dy),
    dx: -t.ex,
    dy: -t.ey,
    ex: t.dx * (fold ? 1 : -1),
    ey: t.dy * (fold ? 1 : -1),
  };
}
function distanceField(mask: Mask) {
  const d = Float32Array.from(mask, (x) => (x ? 0 : 100));
  for (let i = 0; i < d.length; i++) {
    if (i % SIZE) d[i] = Math.min(d[i], d[i - 1] + 1);
    if (i >= SIZE) d[i] = Math.min(d[i], d[i - SIZE] + 1);
  }
  for (let i = d.length - 1; i >= 0; i--) {
    if (i % SIZE < SIZE - 1) d[i] = Math.min(d[i], d[i + 1] + 1);
    if (i < d.length - SIZE) d[i] = Math.min(d[i], d[i + SIZE] + 1);
  }
  return d;
}
function candidates(
  mask: Mask,
  n: number,
  roll: number,
  zoom: number,
  canFold: (turns: string) => boolean,
): State[] {
  const c = Math.cos(roll),
    s = Math.sin(roll),
    field = distanceField(mask);
  const scale = Math.max(
    1.5,
    Math.sqrt((mask.reduce((a, b) => a + b, 0) * 2) / n) * zoom,
  );
  const landmarks: { x: number; y: number }[] = [];
  for (let row = 2; row < SIZE; row += 5)
    for (let col = 2; col < SIZE; col += 5)
      if (mask[row * SIZE + col]) {
        const u = (col + 0.5 - SIZE / 2) / scale,
          v = (SIZE / 2 - row - 0.5) / scale;
        landmarks.push({ x: c * u + s * v, y: -s * u + c * v });
      }
  function cover(tile: Tile, previous?: Float32Array) {
    const x = tile.x + (tile.dx + tile.ex) / 3,
      y = tile.y + (tile.dy + tile.ey) / 3;
    const distances = new Float32Array(landmarks.length);
    let cost = 0;
    for (let i = 0; i < landmarks.length; i++) {
      const d = (landmarks[i].x - x) ** 2 + (landmarks[i].y - y) ** 2;
      distances[i] = Math.min(previous?.[i] ?? Infinity, d);
      cost += distances[i];
    }
    return { distances, penalty: (cost * 5) / Math.max(1, landmarks.length) };
  }
  const samples = [
    [0.12, 0.12],
    [0.72, 0.12],
    [0.12, 0.72],
    [0.4, 0.15],
    [0.15, 0.4],
    [0.37, 0.37],
  ];
  const cache = new Map<number, number>();
  function quality(t: Tile, cellId: number, corner: number) {
    const k = cellId * 4 + corner,
      existing = cache.get(k);
    if (existing !== undefined) return existing;
    let q = 0;
    for (const [u, v] of samples) {
      const x = t.x + u * t.dx + v * t.ex,
        y = t.y + u * t.dy + v * t.ey;
      const col = Math.floor(SIZE / 2 + scale * (c * x - s * y)),
        row = Math.floor(SIZE / 2 - scale * (s * x + c * y));
      const d =
        row < 0 || col < 0 || col >= SIZE || row >= SIZE
          ? 12
          : field[row * SIZE + col];
      q += d === 0 ? 1 : -0.12 - d / scale;
    }
    cache.set(k, q);
    return q;
  }
  const seeds: State[] = [];
  const radius = Math.ceil((SIZE * 0.72) / scale) + 1;
  for (let x = -radius; x <= radius; x++)
    for (let y = -radius; y <= radius; y++)
      for (let r = 0; r < 4; r++) {
        const dx = [1, 0, -1, 0][r],
          dy = [0, 1, 0, -1][r];
        const tile = { x, y, dx, dy, ex: -dy, ey: dx },
          [id, corner] = cell(tile),
          q = quality(tile, id, corner);
        if (q > 0) {
          const { distances, penalty } = cover(tile);
          seeds.push({
            tile,
            turns: "",
            occupied: new Map([[id, 1 << corner]]),
            quality: q,
            angle: roll + (r * Math.PI) / 2,
            distances,
            rank: q - penalty,
          });
        }
      }
  // Start beams in different regions so a long neck or a tail gets a chance.
  const sorted = seeds.sort(
    (a, b) => a.tile.x - b.tile.x || a.tile.y - b.tile.y || a.angle - b.angle,
  );
  const completed: State[] = [];
  for (let band = 0; band < 6; band++) {
    let beam = sorted.filter(
      (_, i) => Math.floor((i * 6) / sorted.length) === band,
    );
    for (let step = 1; step < n; step++) {
      const next: State[] = [];
      for (const state of beam)
        for (const fold of [false, true]) {
          if (fold && !canFold(state.turns)) continue;
          const tile = attachTile(state.tile, fold),
            [id, corner] = cell(tile);
          const used = state.occupied.get(id) ?? 0;
          if (used && used !== 1 << (3 - corner)) continue;
          const occupied = new Map(state.occupied);
          occupied.set(id, used | (1 << corner));
          const q =
            state.quality + quality(tile, id, corner) - (fold ? 0.1 : 0);
          const { distances, penalty } = cover(tile, state.distances);
          next.push({
            tile,
            occupied,
            angle: state.angle,
            turns: state.turns + (fold ? "2" : "0"),
            quality: q,
            distances,
            rank: q - penalty,
          });
        }
      next.sort((a, b) => b.rank - a.rank);
      beam = [];
      const counts = new Map<number, number>();
      for (const st of next) {
        const k =
          key(st.tile.x, st.tile.y) * 8 + (st.tile.dx + 1) * 2 + st.tile.dy;
        const count = counts.get(k) ?? 0;
        if (count >= 3) continue;
        counts.set(k, count + 1);
        beam.push(st);
        if (beam.length >= 26) break;
      }
      if (!beam.length) break;
    }
    completed.push(
      ...beam.filter((st) => st.turns.length === n - 1).slice(0, 6),
    );
  }
  return completed;
}
export function route(turns: number[], length: number): Move[] | null {
  const moves = turns.flatMap((clicks, i) =>
    clicks ? [{ joint: i + 1, clicks }] : [],
  );
  for (const order of [moves, [...moves].reverse()]) {
    const pose = Array<number>(length - 1).fill(0),
      accepted: Move[] = [];
    for (const m of order) {
      let ok = false;
      for (const clicks of m.clicks === 2 ? [2, -2] : [m.clicks]) {
        const move = { ...m, clicks };
        if (!blockedPair(chain(pose), move)) {
          accepted.push(move);
          pose[m.joint - 1] += clicks;
          ok = true;
          break;
        }
      }
      if (!ok) break;
    }
    if (accepted.length === moves.length) return accepted;
  }
  return null;
}

function planarSearch(mask: Mask, length: number): Figure {
  let best: Figure = { length, moves: [], angle: Math.PI / 4, score: 0 };
  const straight = Array<number>(length - 1).fill(0);
  for (let r = 0; r < 8; r++) {
    const angle = (r * Math.PI) / 4,
      score = iou(mask, silhouette(straight, angle));
    if (score > best.score) best = { ...best, angle, score };
  }
  const pool = new Map<
    string,
    { turns: number[]; score: number; angle: number }
  >();
  const clearance = new Map<string, boolean>();
  function canFold(history: string) {
    const cached = clearance.get(history);
    if (cached !== undefined) return cached;
    const turns = Array.from(history.padEnd(length - 1, "0"), Number);
    const ok = !blockedPair(chain(turns), {
      joint: history.length + 1,
      clicks: 2,
    });
    clearance.set(history, ok);
    return ok;
  }
  for (const roll of [0, Math.PI / 4])
    for (const zoom of [1, 0.85, 1.15]) {
      for (const st of candidates(mask, length, roll, zoom, canFold)) {
        const k = `${st.turns}@${st.angle}`;
        if (pool.has(k)) continue;
        const turns = Array.from(st.turns, Number);
        pool.set(k, {
          turns,
          angle: st.angle,
          score: iou(mask, silhouette(turns, st.angle)),
        });
      }
    }
  const ranked = [...pool.values()].sort((a, b) => b.score - a.score);
  const routes = new Map<string, Move[] | null>();
  function checked(turns: number[]) {
    const key = turns.join("");
    if (!routes.has(key)) routes.set(key, route(turns, length));
    return routes.get(key) ?? null;
  }
  const refined = refine(mask, ranked, (turns) => checked(turns) !== null);
  for (const candidate of refined)
    candidate.score = iou(mask, silhouette(candidate.turns, candidate.angle));
  const finalists = ranked.concat(refined).sort((a, b) => b.score - a.score);
  for (const candidate of finalists) {
    if (candidate.score <= best.score) break;
    const moves = checked(candidate.turns);
    if (moves)
      return { length, moves, angle: candidate.angle, score: candidate.score };
  }
  return best;
}
// Keep the planar solution as a baseline. More degrees of freedom can also
// produce unbuildable poses, so compare only complete, playable routes.
export function search(mask: Mask, length: number): Figure {
  if (!LENGTHS.some((n) => n === length))
    throw Error("Unsupported snake length.");
  if (mask.length !== SIZE * SIZE || !mask.includes(1))
    throw Error("Expected a nonempty normalized silhouette.");
  const baseline = planarSearch(mask, length);
  const finalists = fitSpatial(mask, length);
  const attempted = new Set<string>();
  for (const candidate of finalists) {
    const key = candidate.turns.join(",");
    if (attempted.has(key)) continue;
    if (attempted.size >= 32) break;
    attempted.add(key);
    const moves =
      route(candidate.turns, length) ?? planUnfold(candidate.turns, 2 * length);
    if (!moves) continue;
    // Replay forward using the same continuous clearance checks as imports.
    // Mathematically equivalent signed turns can land on opposite sides of a
    // pixel boundary, so report the score of the actual playback sequence.
    let turns: number[];
    try {
      turns = validateMoves(length, moves);
    } catch {
      continue;
    }
    const score = iou(mask, silhouette(turns, candidate.angle, candidate.view));
    if (score > baseline.score)
      return {
        length,
        moves,
        angle: candidate.angle,
        view: candidate.view,
        score,
      };
  }
  return baseline;
}
export function importRecipe(json: string, mask: Mask): Figure {
  const obj = JSON.parse(json);
  if (
    obj?.version !== 1 ||
    ![12, 24, 36, 48].includes(obj.length) ||
    !Array.isArray(obj.moves) ||
    obj.moves.length > 144 ||
    obj.moves.some(
      (m: unknown) =>
        !m || typeof m !== "object" || !("joint" in m) || !("clicks" in m),
    )
  )
    throw Error(
      "Expected version 1, a supported length and up to 144 joint moves.",
    );
  const turns = validateMoves(obj.length, obj.moves);
  let angle = 0,
    score = 0;
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8,
      q = iou(mask, silhouette(turns, a));
    if (q > score) {
      score = q;
      angle = a;
    }
  }
  return {
    length: obj.length,
    moves: obj.moves.map((m: Move) => ({ joint: m.joint, clicks: m.clicks })),
    angle,
    score,
  };
}
