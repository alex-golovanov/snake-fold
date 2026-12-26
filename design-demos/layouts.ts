import { difficulty } from "../src/catalog";
import type { StudioPage } from "./page";
import {
  escapeText as esc,
  notationDetails,
  type Preset,
  presetShelf,
  routeNotes,
} from "./presets";

import { foldTransport } from "./transport";

export type Layout = "gallery" | "workbench" | "manual";
export function readLayout(value: string | null): Layout | undefined {
  if (value === null) return "gallery";
  if (value === "gallery" || value === "workbench" || value === "manual")
    return value;
}

function panelHref(page: StudioPage, p: Preset, panel: string) {
  const url = page.href(`studio.html${page.url.search}`);
  url.searchParams.set("preset", p.id);
  url.searchParams.set("panel", panel);
  return url.pathname + url.search;
}
function catalogOnly(page: StudioPage, layout: Layout) {
  const params = new URLSearchParams(page.url.search);
  if (params.has("panel")) return params.get("panel") === "library";
  return layout === "gallery" && !params.has("preset") && !params.has("figure");
}
export function navigation(
  page: StudioPage,
  layout: Layout,
  p: Preset,
  browsing: boolean,
) {
  const library = panelHref(page, p, "library");
  const link =
    !browsing || page.url.searchParams.has("preset")
      ? {
          label: browsing ? `Return to ${p.name}` : "Browse shapes",
          href: browsing ? panelHref(page, p, "figure") : library,
        }
      : undefined;
  if (page.host) {
    page.host.onLinks(link ? [link] : []);
    return;
  }
  const header = page.body.querySelector("header");
  if (!header) throw Error("The studio requires a header element.");
  const context =
    layout === "manual"
      ? "Folding manual"
      : layout === "workbench"
        ? "Workbench"
        : "Fold studio";
  header.innerHTML = `<a class="brand" href="${esc(library)}"><i aria-hidden="true"></i>Snake Fold</a>
    <span class="ux-context">${context}</span>
    ${link ? `<nav aria-label="Studio"><a class="ux-nav-link" href="${esc(link.href)}">${esc(link.label)}</a></nav>` : ""}`;
}

function credits(p: Preset) {
  return `<a class="ux-credit" href="${p.source}" target="_blank" rel="noreferrer">${p.collection === "geometry" ? "Geometry and credits" : "Original catalog entry"}<span aria-hidden="true"> ↗</span></a>`;
}
function facts(p: Preset) {
  const level = difficulty(p.collection);
  return `<div class="ux-facts"><span>${esc(p.tags.join(", "))}</span><span>${p.figure.length} wedges</span><span>${p.steps.length} folds</span>${level === "Unrated" ? "" : `<span>${level}</span>`}</div>`;
}
function model(p: Preset) {
  return `<div class="ux-model">
    <div class="stage"><canvas data-len="${p.figure.length}" tabindex="0" aria-label="Rotate ${esc(p.name)} with the arrow keys. Press Q or E to roll."></canvas><span class="hint">Drag to rotate</span>${foldTransport()}</div>
    </div>`;
}
function sequence(p: Preset, expanded: boolean) {
  const rows = p.figure.moves
    .map((move, i) => {
      const turn = move.clicks > 0 ? "Counterclockwise" : "Clockwise";
      return `<li><button data-step="${i + 1}"><span class="ux-number">${String(i + 1).padStart(2, "0")}</span><b>Joint ${move.joint}</b><span>${turn} ${Math.abs(move.clicks) * 90}°</span><code>${esc(p.codes[i])}</code></button></li>`;
    })
    .join("");
  return `<details class="ux-sequence" ${expanded ? "open" : ""}><summary>Fold sequence <span>${p.steps.length} moves</span></summary><ol>${rows}</ol></details>`;
}

function dock() {
  return `<section class="ux-dock" aria-label="Folding instructions" hidden>
    <div class="ux-readout" aria-live="polite" aria-atomic="true"><div class="ux-step-label" id="ux-step-label"></div><h2 id="ux-title"></h2><p id="ux-instruction"></p></div>
    </section>`;
}
function title(p: Preset) {
  return `<div class="ux-title"><h1>${esc(p.name)}</h1>${facts(p)}</div>`;
}
export function renderLayout(page: StudioPage, layout: Layout, p: Preset) {
  page.body.dataset.layout = layout;
  const browsing = catalogOnly(page, layout);
  page.body.dataset.panel = browsing ? "library" : "figure";
  navigation(page, layout, p, browsing);
  if (browsing) {
    return `<div class="ux-collection"><h1>Shape library</h1>${presetShelf(page.url.search, "")}</div>`;
  }
  const flag =
    p.omitted.length > 0 ||
    p.route === "unchecked" ||
    p.route === "intersection";
  const guide = dock() + (flag ? routeNotes(p) : "");
  const sources = `<div class="ux-sources">${credits(p)}${notationDetails(p, !flag)}</div>`;
  const content =
    layout === "manual"
      ? `<div class="ux-manual-spread"><section class="ux-manual-copy">${title(p)}${guide}</section>${model(p)}</div><div class="ux-appendix">${sequence(p, true)}${sources}</div>`
      : `<section class="ux-figure">${title(p)}${model(p)}${guide}${sequence(p, false)}${sources}</section>`;
  if (layout === "workbench")
    return `<div class="ux-bench"><div class="ux-rail">${presetShelf(page.url.search)}</div>${content}</div>`;
  return content;
}
export function updateLayoutStep(
  main: HTMLElement,
  p: Preset,
  step: number,
  inspecting: boolean,
) {
  const dock = main.querySelector<HTMLElement>(".ux-dock");
  if (!dock) return;
  dock.hidden = !inspecting;
  if (!inspecting) return;
  const label = main.querySelector("#ux-step-label");
  const heading = main.querySelector("#ux-title");
  const instruction = main.querySelector("#ux-instruction");
  if (!label || !heading || !instruction) return;
  const move = p.figure.moves[step - 1];
  label.textContent =
    step === 0
      ? "Starting position"
      : `Fold ${step} of ${p.steps.length} · ${p.codes[step - 1]}`;
  heading.textContent =
    step === 0 ? "Straighten the snake" : `Hold wedge ${move.joint}`;
  instruction.textContent =
    step === 0
      ? "Lay the snake flat. Count wedges from the end you hold."
      : `Look from the moving tail toward the held wedge. Turn the tail ${Math.abs(move.clicks) * 90}° ${move.clicks > 0 ? "counterclockwise" : "clockwise"}.`;
  revealCurrentFold(main);
}

export function revealCurrentFold(main: HTMLElement) {
  const row = main.querySelector<HTMLElement>(
    '.ux-sequence[open] [aria-current="step"]',
  );
  const list = row?.closest("ol");
  if (!row || !list?.clientHeight) return;
  if (
    row.offsetTop < list.scrollTop ||
    row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight
  ) {
    list.scrollTop = row.offsetTop - (list.clientHeight - row.offsetHeight) / 2;
  }
}
