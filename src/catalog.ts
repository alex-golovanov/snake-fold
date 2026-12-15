import type { Move } from "./mechanism";

export type WolterCollection = "easy" | "hard" | "manuals" | "fansfriends";
export type Collection = WolterCollection | "holen" | "geometry" | "cubidi";
export const collectionNames = {
  easy: "Easy figures",
  hard: "Hard figures",
  manuals: "From manuals",
  fansfriends: "Fans & Friends",
  holen: "Holen collection",
  cubidi: "CUBIDI Magic Snake",
  geometry: "Geometry studies",
};
export type RouteKind =
  | "published"
  | "computed"
  | "reordered"
  | "checked"
  | "unchecked"
  | "intersection";
export interface CatalogRecord {
  id: string;
  name: string;
  credit?: string;
  source: string;
  collection: Collection;
  tags: string[];
  camera: number[];
  pose: string;
  steps: number[][];
  notation: string;
  route: RouteKind;
  unverifiedSteps?: number[];
  omitted: string[];
}
export function readNotation(notation: string, length = 24) {
  const turns = Array<number>(length - 1).fill(0),
    moves: Move[] = [],
    omitted: string[] = [];
  for (const token of notation.split("-")) {
    const m = /^(\d+)([LR])([0-3])$/i.exec(token.trim());
    if (!m) {
      omitted.push(token);
      continue;
    }
    const left = m[2].toUpperCase() === "L",
      joint = 2 * Number(m[1]) - (left ? 2 : 1);
    if (joint < 1 || joint >= length) {
      omitted.push(token);
      continue;
    }
    const setting = (Number(m[3]) * (left ? -1 : 1) + 4) % 4;
    const delta = (setting - turns[joint - 1] + 4) % 4;
    if (delta) moves.push({ joint, clicks: delta === 3 ? -1 : delta });
    turns[joint - 1] = setting;
  }
  return { turns, moves, omitted };
}
// A catalog digit is an absolute setting, even when a route visits a hinge twice.
export function stepCodes(moves: Move[]) {
  const state: number[] = [];
  return moves.map(({ joint, clicks }) => {
    const v = ((state[joint - 1] ?? 0) + clicks + 4) % 4;
    state[joint - 1] = v;
    const left = joint % 2 === 0;
    return (
      Math.floor(joint / 2) +
      1 +
      (left ? "L" : "R") +
      (((left ? -v : v) + 4) % 4)
    );
  });
}
export function difficulty(group?: Collection) {
  return group === "easy" ? "Easy" : group === "hard" ? "Hard" : "Unrated";
}
export function matchesCatalog(
  p: { name: string; credit?: string; tags: string[]; collection?: Collection },
  q: string,
  level: string,
  tags: readonly string[] | string,
) {
  const selectedTags = typeof tags === "string" ? (tags ? [tags] : []) : tags;
  const words = [
    p.name,
    p.credit ?? "",
    ...p.tags,
    p.collection ? collectionNames[p.collection] : "",
  ]
    .join(" ")
    .toLowerCase();
  return (
    (!level || difficulty(p.collection) === level) &&
    (!selectedTags.length ||
      selectedTags.some((tag) => p.tags.includes(tag))) &&
    q
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .every((w) => words.includes(w))
  );
}
