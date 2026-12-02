import { createHash, randomUUID } from "node:crypto";
import { mkdir, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import savedRoutes from "../examples/clearance-routes.json";
import featured from "../examples/presets.json";
import {
  type CatalogRecord,
  type Collection,
  readNotation,
} from "../src/catalog";
import { blockedPair, overlap, validateMoves } from "../src/collision";
import { chain, type Move } from "../src/mechanism";
import { planUnfold, route } from "../src/unfold";
import { tagsFor } from "./catalog-tags";

export const revision = "94754b46f89e51889026924c1a3a0c79f6dd7d00";
const digest =
  "80efbd011f0285cf66059b759158801c9a3d704edc6688b4df20531ad31a8aeb";
const source =
  "https://raw.githubusercontent.com/doranchak/rubiks-snake/" +
  revision +
  "/data/figures.json";
const checksum = (text: string) =>
  createHash("sha256").update(text).digest("hex");
export async function catalogText() {
  const dir = join(import.meta.dir, "../.local/catalog");
  const path = join(dir, `${revision}.json`);
  const file = Bun.file(path);
  if (await file.exists()) {
    const cached = await file.text();
    if (checksum(cached) === digest) return cached;
  }
  const response = await fetch(source, { signal: AbortSignal.timeout(20000) });
  if (!response.ok)
    throw Error(`Could not read the fold catalog (HTTP ${response.status}).`);
  const text = await response.text();
  if (checksum(text) !== digest)
    throw Error("Catalog checksum differs from the pinned revision.");
  await mkdir(dir, { recursive: true });
  const tmp = join(dir, `${randomUUID()}.partial`);
  try {
    await Bun.write(tmp, text);
    await rename(tmp, path);
  } finally {
    await rm(tmp, { force: true });
  }
  return text;
}
interface Entry {
  id: string;
  title: string;
  notation: string;
  rotation: string;
}
function catalogOrder(moves: Move[]) {
  const t = Array<number>(23).fill(0),
    path: Move[] = [];
  for (const move of moves) {
    const poses = chain(t);
    const m = blockedPair(poses, move)
      ? { ...move, clicks: -move.clicks }
      : move;
    if (m !== move && (Math.abs(m.clicks) !== 2 || blockedPair(poses, m)))
      return null;
    path.push(m);
    t[m.joint - 1] += m.clicks;
  }
  return path;
}
export function compileCatalog(text: string): CatalogRecord[] {
  const file = JSON.parse(text) as { figures: Record<Collection, Entry[]> };
  const lines = new Map<string, number>();
  text.split("\n").forEach((line, i) => {
    for (const match of line.matchAll(/"id"\s*:\s*"([^"]+)"/g))
      lines.set(match[1], i + 1);
  });
  const result: CatalogRecord[] = [];
  const clearanceRoutes: Record<string, number[][]> = savedRoutes;
  for (const group of ["easy", "hard", "manuals", "fansfriends"] as const) {
    for (const entry of file.figures[group]) {
      const seed = featured.find((p) => p.entry === entry.id);
      const { turns, moves, omitted } = readNotation(entry.notation);
      const pose = turns.join(""),
        ps = chain(turns);
      const collision = ps.some((p, i) =>
        ps.slice(i + 2).some((q) => overlap(p, q)),
      );
      const original = collision ? null : catalogOrder(moves);
      const alternate =
        original || collision
          ? null
          : (clearanceRoutes[entry.id]?.map(([joint, clicks]) => ({
              joint,
              clicks,
            })) ??
            route(
              turns.map((t) => (t === 3 ? -1 : t)),
              24,
            ) ??
            planUnfold(turns, 120));
      const path = original ?? alternate ?? moves;
      if (original || alternate) {
        const replay = validateMoves(24, path)
          .map((n) => ((n % 4) + 4) % 4)
          .join("");
        if (replay !== pose) throw Error(`Incorrect end pose for ${entry.id}`);
      }
      const [x, y, z] = JSON.parse(entry.rotation).map(
        (d: number) => (d * Math.PI) / 180,
      );
      const [label, by] =
        group === "fansfriends"
          ? entry.title.split(/\s+-\s+(?:by\s+)?/i)
          : [entry.title, undefined];
      const name =
        seed?.name ??
        (label === "."
          ? `Untitled ${Number(entry.id.split("-")[1]) + 1}`
          : label);
      const line = lines.get(entry.id);
      if (line === undefined)
        throw Error(`Missing source location for ${entry.id}.`);
      result.push({
        id: seed?.id ?? entry.id,
        entry: entry.id,
        name,
        credit: by,
        line,
        collection: group,
        tags: tagsFor(group, entry.id),
        camera: seed?.camera ?? [-z, y, Math.PI - x],
        pose,
        steps: path.map((m) => [m.joint, m.clicks]),
        notation: entry.notation,
        omitted,
        route: original
          ? "published"
          : alternate
            ? "reordered"
            : collision
              ? "intersection"
              : "unchecked",
      });
    }
  }
  const rank = new Map(featured.map((p, i) => [p.id, i]));
  return result.sort(
    (a, b) => (rank.get(a.id) ?? 100) - (rank.get(b.id) ?? 100),
  );
}
