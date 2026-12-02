import {
  type CatalogRecord,
  collectionNames,
  difficulty,
  matchesCatalog,
  stepCodes,
} from "../src/catalog";
import { chain } from "../src/mechanism";
import { drawSnake } from "./model";
import { orientation } from "./orbit";

declare const FOLD_CATALOG: CatalogRecord[];
const source =
  "https://github.com/doranchak/rubiks-snake/blob/94754b46f89e51889026924c1a3a0c79f6dd7d00/data/figures.json";
export function makePreset(record: CatalogRecord) {
  const [angle, yaw, pitch] = record.camera;
  const moves = record.steps.map(([joint, clicks]) => ({ joint, clicks }));
  return {
    ...record,
    source: source + "#L" + record.line,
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
  typeof FOLD_CATALOG === "undefined" ? [] : FOLD_CATALOG.map(makePreset);
export function selectedPreset(query: URLSearchParams, items = presets) {
  if (query.has("preset"))
    return items.find((p) => p.id === query.get("preset")) ?? items[0];
  if (query.has("subject")) return;
  const figure = query.get("figure");
  if (!figure) return items[0];
  if (figure === "cobra" && query.has("wedges")) return;
  return items.find((p) => p.id === figure);
}
export function presetHref(page: string, id: string, search: string) {
  const params = new URLSearchParams(search);
  params.delete("figure");
  params.delete("subject");
  params.delete("wedges");
  params.set("preset", id);
  return page + "?" + params;
}
export function escapeText(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
const tags = [...new Set(presets.flatMap((p) => p.tags))].sort();
function selectFilter(
  label: string,
  key: string,
  options: string[],
  value: string,
  all: string,
) {
  return (
    "<label>" +
    label +
    '<span class="select-frame"><select data-filter="' +
    key +
    '"><option value="">' +
    all +
    "</option>" +
    options
      .map(
        (opt) =>
          "<option" +
          (value === opt ? " selected" : "") +
          ">" +
          opt +
          "</option>",
      )
      .join("") +
    "</select></span></label>"
  );
}
export function presetShelf(heading = "Shape library") {
  const q = new URLSearchParams(location.search);
  return (
    '<section class="preset-shelf" aria-label="Shape library">' +
    (heading
      ? '<div class="shelf-heading"><h2>' + heading + "</h2></div>"
      : "") +
    '<label class="catalog-search"><span class="sr-only">Search shapes or creators</span><input type="search" data-filter="q" placeholder="Search shapes or creators" value="' +
    escapeText(q.get("q") ?? "") +
    '"></label>' +
    '<div class="catalog-filters">' +
    selectFilter(
      "Difficulty",
      "difficulty",
      ["Easy", "Hard", "Unrated"],
      q.get("difficulty") ?? "",
      "All levels",
    ) +
    selectFilter(
      "Category",
      "tag",
      tags,
      q.get("tag") ?? "",
      "All categories",
    ) +
    "</div>" +
    '<div id="catalog-results"></div></section>'
  );
}
export function showCatalog(root: HTMLElement, selected: Preset) {
  const area = root.querySelector<HTMLElement>("#catalog-results");
  if (!area) return;
  const q = new URLSearchParams(location.search);
  const items = presets.filter((p) =>
    matchesCatalog(
      p,
      q.get("q") ?? "",
      q.get("difficulty") ?? "",
      q.get("tag") ?? "",
    ),
  );
  const design = document.body.dataset.layout;
  const gallery = design && document.body.dataset.panel === "library";
  const pageSize = design === "gallery" || design === "manual" ? 16 : 8;
  const pages = Math.ceil(items.length / pageSize);
  const page = Math.min(
    pages || 1,
    Math.max(1, Math.trunc(Number(q.get("page"))) || 1),
  );
  const results = items.slice((page - 1) * pageSize, page * pageSize);
  const filtered = ["q", "tag", "difficulty"].some((k) => q.get(k));
  area.innerHTML =
    '<div class="catalog-count"><span role="status">' +
    items.length +
    " " +
    (items.length === 1 ? "shape" : "shapes") +
    "</span>" +
    (filtered ? "<button data-clear-filters>Clear filters</button>" : "") +
    "</div>" +
    (results.length
      ? '<nav class="preset-grid" aria-label="Shape presets"' +
        (gallery && page === 1 && !filtered ? " data-feature-first" : "") +
        ">" +
        results
          .map((p) => {
            const level = difficulty(p.collection);
            const meta =
              p.credit ??
              (level === "Unrated" ? collectionNames[p.collection] : level);
            const target = new URL(
              presetHref("studio.html", p.id, location.search),
              location.href,
            );
            if (design) {
              target.searchParams.set("panel", "figure");
              target.searchParams.delete("step");
            }
            return (
              '<a href="' +
              escapeText(target.pathname + target.search) +
              '"' +
              (selected.id === p.id &&
              (!design || document.body.dataset.panel === "figure")
                ? ' aria-current="true"'
                : "") +
              '><canvas data-thumb="' +
              p.id +
              '" aria-hidden="true"></canvas><span><b>' +
              escapeText(p.name) +
              "</b><small>" +
              escapeText(
                design ? p.tags[0] + " · " + p.steps.length + " folds" : meta,
              ) +
              "</small></span></a>"
            );
          })
          .join("") +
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
      input.value = "";
      url.searchParams.delete(input.dataset.filter!);
    }
  } else if (value) url.searchParams.set(key, value);
  else url.searchParams.delete(key);
  history.replaceState(null, "", url);
  for (const a of document.querySelectorAll<HTMLAnchorElement>(
    "header a, [data-guide-link]",
  )) {
    const to = new URL(a.href);
    for (const k of ["q", "tag", "difficulty", "page"]) {
      if (url.searchParams.has(k))
        to.searchParams.set(k, url.searchParams.get(k)!);
      else to.searchParams.delete(k);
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
export function paintThumbnails(root: HTMLElement) {
  for (const canvas of root.querySelectorAll<HTMLCanvasElement>(
    "canvas[data-thumb]",
  )) {
    const p = presets.find((p) => p.id === canvas.dataset.thumb);
    if (p)
      drawSnake(
        canvas,
        chain([...p.pose].map(Number)),
        orientation(p.figure.angle, p.figure.view),
      );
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
    notes.push(
      "The source instruction " + token + " " + reason + ". Playback skips it.",
    );
  }
  return notes.length
    ? '<p class="route-note">' + escapeText(notes.join(" ")) + "</p>"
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
