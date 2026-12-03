import { Quaternion } from "three";
import {
  type CatalogRecord,
  collectionNames,
  difficulty,
  matchesCatalog,
  stepCodes,
} from "../src/catalog";
import { chain, poseAt } from "../src/mechanism";
import { drawSnake } from "./model";
import { bindOrbit, orientation } from "./orbit";
import { catalogStudies, openStudy } from "./solid-study";

declare const FOLD_CATALOG: CatalogRecord[];
const source =
  "https://github.com/doranchak/rubiks-snake/blob/94754b46f89e51889026924c1a3a0c79f6dd7d00/data/figures.json";
export function makePreset(record: CatalogRecord) {
  const [angle, yaw, pitch] = record.camera;
  const moves = record.steps.map(([joint, clicks]) => ({ joint, clicks }));
  return {
    ...record,
    source: `${source}#L${record.line}`,
    codes: stepCodes(moves),
    figure: {
      length: record.pose.length + 1,
      angle,
      view: { yaw, pitch },
      moves,
    },
  };
}
export type Preset = ReturnType<typeof makePreset>;
export const presets =
  typeof window === "undefined" ? [] : FOLD_CATALOG.map(makePreset);
const catalog = [...presets, ...catalogStudies];
type CatalogTile = (typeof catalog)[number];
const pieceCount = (p: CatalogTile) =>
  "study" in p ? p.length : p.figure.length;
const pieceCounts = [...new Set(catalog.map(pieceCount))]
  .sort((a, b) => a - b)
  .map(String);
const filterKeys = ["q", "tag", "difficulty", "pieces"];
export const catalogQueryKeys = [...filterKeys, "page"];

function selectedPieceCount(query: URLSearchParams) {
  const count = query.get("pieces") ?? "";
  return pieceCounts.includes(count) ? count : "";
}

export function selectedPreset(query: URLSearchParams, items = presets) {
  if (query.has("preset"))
    return items.find((p) => p.id === query.get("preset")) ?? items[0];
  if (query.has("subject") || query.has("study")) return;
  const figure = query.get("figure");
  if (!figure) return items[0];
  if (figure === "cobra" && query.has("wedges")) return;
  return items.find((p) => p.id === figure);
}
export function presetHref(page: string, id: string, search: string) {
  const params = new URLSearchParams(search);
  params.delete("figure");
  params.delete("subject");
  params.delete("study");
  params.delete("wedges");
  params.set("preset", id);
  return `${page}?${params}`;
}
export function libraryHref(search: string) {
  const params = new URLSearchParams(search);
  for (const key of ["preset", "figure", "subject", "study", "wedges", "step"])
    params.delete(key);
  params.set("panel", "library");
  return `studio.html?${params}`;
}
export function escapeText(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
const tags = [...new Set(catalog.flatMap((p) => p.tags))].sort();
function filterChoices(
  key: "difficulty" | "tag",
  choices: string[],
  selected: string[],
) {
  const level = key === "difficulty";
  const buttons = choices.map((value) => {
    const text = escapeText(value);
    return `<label class="filter-option"><input class="sr-only" type="${level ? "radio" : "checkbox"}" name="${key}" data-filter="${key}" value="${text}"${selected.includes(value) ? " checked" : ""}><span>${text || "All"}</span></label>`;
  });
  return `<fieldset class="filter-${key}"><legend>${level ? "Difficulty" : "Tags <small>Match any</small>"}</legend><div class="filter-options">${buttons.join("")}</div></fieldset>`;
}
export function presetShelf(heading = "Shape library") {
  const q = new URLSearchParams(location.search);
  const pieces = selectedPieceCount(q);
  return (
    '<section class="preset-shelf" aria-label="Shape library">' +
    (heading ? `<div class="shelf-heading"><h2>${heading}</h2></div>` : "") +
    '<label class="catalog-search"><span>Search</span><input type="search" data-filter="q" placeholder="Shapes or creators" value="' +
    escapeText(q.get("q") ?? "") +
    '"></label>' +
    '<label class="catalog-pieces"><span>Pieces</span><select data-filter="pieces"><option value="">Any count</option>' +
    pieceCounts
      .map(
        (count) =>
          `<option value="${count}"${pieces === count ? " selected" : ""}>${count} pieces</option>`,
      )
      .join("") +
    "</select></label>" +
    filterChoices(
      "difficulty",
      ["", "Easy", "Hard", "Unrated"],
      [q.get("difficulty") ?? ""],
    ) +
    filterChoices("tag", tags, q.getAll("tag")) +
    '<div id="catalog-results"></div></section>'
  );
}
function presetCard(
  p: CatalogTile,
  selected: Preset,
  design: string | undefined,
) {
  const level = difficulty("study" in p ? undefined : p.collection);
  const details =
    "study" in p
      ? ["Fold study"]
      : design
        ? [...p.tags, `${p.steps.length} folds`]
        : [
            p.credit ??
              (level === "Unrated" ? collectionNames[p.collection] : level),
          ];
  const meta = [`${pieceCount(p)} pieces`, ...details].join(" · ");
  const target = new URL(
    presetHref("studio.html", p.id, location.search),
    location.href,
  );
  if ("study" in p) {
    target.searchParams.delete("preset");
    target.searchParams.delete("panel");
    target.searchParams.set("study", p.study);
    target.searchParams.set("wedges", String(p.length));
  } else if (design) {
    target.searchParams.set("panel", "figure");
  }
  if (design || "study" in p) target.searchParams.delete("step");
  const current =
    selected.id === p.id &&
    (!design || document.body.dataset.panel === "figure");
  return `<a href="${escapeText(target.pathname + target.search)}" aria-describedby="catalog-orbit"${current ? ' aria-current="true"' : ""}><canvas data-thumb="${p.id}" aria-hidden="true"></canvas><span><b>${escapeText(p.name)}</b><small>${escapeText(meta)}</small></span></a>`;
}

const figuresPerBlock = 5;
const galleryPageSize = 3 * figuresPerBlock;

function galleryGroups(cards: string[]) {
  const groups: string[] = [];
  for (let i = 0; i < cards.length; i += figuresPerBlock) {
    const group = cards.slice(i, i + figuresPerBlock);
    if (group.length < figuresPerBlock) {
      groups.push(
        `<div class="gallery-group gallery-remainder" data-count="${group.length}">${group.join("")}</div>`,
      );
      break;
    }
    const right = groups.length % 2 === 1;
    const feature = right ? 2 : 0;
    group[feature] = `<div class="gallery-feature">${group[feature]}</div>`;
    groups.push(
      `<div class="gallery-group gallery-mosaic${right ? " feature-right" : ""}">${group.join("")}</div>`,
    );
  }
  return groups.join("");
}
export function showCatalog(root: HTMLElement, selected: Preset) {
  const area = root.querySelector<HTMLElement>("#catalog-results");
  if (!area) return;
  const q = new URLSearchParams(location.search);
  const selectedTags = q.getAll("tag").filter(Boolean);
  const pieces = selectedPieceCount(q);
  const items = catalog.filter(
    (p) =>
      (!pieces || String(pieceCount(p)) === pieces) &&
      matchesCatalog(
        p,
        q.get("q") ?? "",
        q.get("difficulty") ?? "",
        selectedTags,
      ),
  );
  const design = document.body.dataset.layout;
  const gallery = design && document.body.dataset.panel === "library";
  const pageSize =
    design === "gallery" || design === "manual" ? galleryPageSize : 8;
  const pages = Math.ceil(items.length / pageSize);
  const page = Math.min(
    pages || 1,
    Math.max(1, Math.trunc(Number(q.get("page"))) || 1),
  );
  const results = items.slice((page - 1) * pageSize, page * pageSize);
  const cards = results.map((p) => presetCard(p, selected, design));
  const filtered = filterKeys.some((k) => (k === "pieces" ? pieces : q.get(k)));
  area.innerHTML =
    '<div class="catalog-count"><span role="status">' +
    items.length +
    " " +
    (items.length === 1 ? "shape" : "shapes") +
    "</span>" +
    (filtered ? "<button data-clear-filters>Clear filters</button>" : "") +
    (results.length
      ? '<span id="catalog-orbit">Drag to rotate<span class="sr-only"> or use the arrow keys on a focused tile.</span></span>'
      : "") +
    "</div>" +
    (results.length
      ? '<nav class="preset-grid" aria-label="Shape presets">' +
        (gallery ? galleryGroups(cards) : cards.join("")) +
        "</nav>"
      : '<p class="catalog-empty">No shapes match these filters.</p>') +
    (pages > 1
      ? '<div class="catalog-pager"><button aria-label="Previous results" data-page="' +
        (page - 1) +
        '" ' +
        (page === 1 ? "disabled" : "") +
        ">←</button><span>Page " +
        page +
        " of " +
        pages +
        '</span><button aria-label="Next results" data-page="' +
        (page + 1) +
        '" ' +
        (page === pages ? "disabled" : "") +
        ">→</button></div>"
      : "");
  paintThumbnails(root);
}
export function updateCatalog(
  root: HTMLElement,
  p: Preset,
  key: string,
  value: string,
) {
  const url = new URL(location.href);
  if (key !== "page") url.searchParams.delete("page");
  if (key === "clear") {
    for (const input of root.querySelectorAll<
      HTMLInputElement | HTMLSelectElement
    >("[data-filter]")) {
      if (input instanceof HTMLSelectElement || input.type === "search")
        input.value = "";
      else input.checked = input.type === "radio" && !input.value;
    }
    for (const filter of filterKeys) url.searchParams.delete(filter);
  } else if (key === "tag") {
    url.searchParams.delete(key);
    for (const input of root.querySelectorAll<HTMLInputElement>(
      '[data-filter="tag"]:checked',
    ))
      url.searchParams.append(key, input.value);
  } else if (value) url.searchParams.set(key, value);
  else url.searchParams.delete(key);
  history.replaceState(null, "", url);
  for (const a of document.querySelectorAll<HTMLAnchorElement>(
    "header a, [data-guide-link]",
  )) {
    const to = new URL(a.href);
    for (const k of catalogQueryKeys) {
      to.searchParams.delete(k);
      for (const v of url.searchParams.getAll(k)) to.searchParams.append(k, v);
    }
    a.href = to.href;
  }
  showCatalog(root, p);
  if (key === "page" && document.body.dataset.layout) {
    root.querySelector<HTMLAnchorElement>(".preset-grid a")?.focus();
  }
  if (key === "clear")
    root.querySelector<HTMLInputElement>('[data-filter="q"]')?.focus();
}
const tilePainters = new WeakMap<HTMLCanvasElement, () => void>();
export function paintThumbnails(root: HTMLElement) {
  for (const canvas of root.querySelectorAll<HTMLCanvasElement>(
    "canvas[data-thumb]",
  )) {
    let paint = tilePainters.get(canvas);
    if (!paint) {
      const p = catalog.find((p) => p.id === canvas.dataset.thumb);
      const link = canvas.closest("a");
      if (!p || !link) continue;
      const study = "study" in p ? openStudy(p.study, String(p.length)) : null;
      const figure = "study" in p ? study?.figure : p.figure;
      if (!figure) continue;
      const poses =
        "study" in p
          ? poseAt(figure.length, figure.moves, figure.moves.length)
          : chain([...p.pose].map(Number));
      const camera = orientation(figure.angle, figure.view);
      if (study)
        camera.multiply(new Quaternion().setFromRotationMatrix(study.rotation));
      paint = () => drawSnake(canvas, poses, camera);
      tilePainters.set(canvas, paint);
      bindOrbit(canvas, camera, paint, { link });
    }
    paint();
  }
}
export function routeNotes(p: Preset) {
  const notes: string[] = [];
  if (p.route === "reordered")
    notes.push(
      "Playback uses a collision-checked route to the published joint settings.",
    );
  if (p.route === "unchecked")
    notes.push(
      "This is the published move order. Some turns could not be cleared by the simulator.",
    );
  if (p.route === "intersection")
    notes.push("Two wedges intersect in the published pose in this simulator.");
  for (const token of p.omitted) {
    const reason = /^\d+[LR]$/i.test(token)
      ? "has no angle"
      : "does not address a joint on this snake";
    notes.push(`The source instruction ${token} ${reason}. Playback skips it.`);
  }
  return notes.length
    ? `<p class="route-note">${escapeText(notes.join(" "))}</p>`
    : "";
}
export function notationDetails(p: Preset, includeNotes = true) {
  return (
    '<details class="notation"><summary>Published notation</summary><p>Count wedges 1–24 from the held end. Catalog pieces 1, 2 and 3 correspond to wedges 1, 3 and 5. L picks the joint immediately before that wedge and R the one after it. The last digit is its setting in quarter turns from straight. For example, 2L3 selects joint 2 between wedges 2 and 3.</p><code>' +
    escapeText(p.notation.replaceAll("-", " · ")) +
    "</code></details>" +
    (includeNotes ? routeNotes(p) : "")
  );
}
