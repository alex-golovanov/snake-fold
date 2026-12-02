import { difficulty } from "../src/catalog";
import {
  escapeText as esc,
  notationDetails,
  type Preset,
  presetShelf,
  routeNotes,
} from "./presets";

export type Layout = "gallery" | "workbench" | "manual";
export function readLayout(value: string | null): Layout | undefined {
  if (value === null) return "gallery";
  if (value === "gallery" || value === "workbench" || value === "manual")
    return value;
}

function panelHref(p: Preset, panel: string) {
  const url = new URL("studio.html", location.href);
  url.search = location.search;
  url.searchParams.set("preset", p.id);
  url.searchParams.set("panel", panel);
  return esc(url.pathname + url.search);
}
function catalogOnly(layout: Layout) {
  const params = new URLSearchParams(location.search);
  if (params.has("panel")) return params.get("panel") === "library";
  return layout === "gallery" && !params.has("preset") && !params.has("figure");
}
function navigation(layout: Layout, p: Preset, browsing: boolean) {
  const header = document.querySelector("header");
  if (!header) throw Error("The studio requires a header element.");
  const library = panelHref(p, "library");
  const figure = panelHref(p, "figure");
  const context =
    layout === "manual"
      ? "Folding manual"
      : layout === "workbench"
        ? "Workbench"
        : "Fold studio";
  header.innerHTML = `<a class="brand" href="${library}"><i aria-hidden="true"></i>Snake Fold</a>
    <span class="ux-context">${context}</span>
    ${!browsing || new URLSearchParams(location.search).has("preset") ? `<nav aria-label="Studio"><a class="ux-nav-link" href="${browsing ? figure : library}">${browsing ? `Return to ${esc(p.name)}` : "Browse shapes"}</a></nav>` : ""}`;
}

function credits(p: Preset) {
  return `<a class="ux-credit" href="${p.source}" target="_blank" rel="noreferrer">Original catalog entry<span aria-hidden="true"> ↗</span></a>`;
}
function facts(p: Preset) {
  const level = difficulty(p.collection);
  return `<div class="ux-facts"><span>${esc(p.tags.join(", "))}</span><span>${p.figure.length} wedges</span><span>${p.steps.length} folds</span>${level === "Unrated" ? "" : `<span>${level}</span>`}</div>`;
}
function model(p: Preset) {
  return `<div class="ux-model">
    <div class="stage"><canvas data-len="${p.figure.length}" tabindex="0" aria-label="Rotate ${esc(p.name)} with the arrow keys. Press Q or E to roll."></canvas></div>
    <div class="ux-model-tools"><span>Drag to rotate</span><button type="button" class="ux-text" data-act="home-view">Reset view</button></div>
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
  return `<section class="ux-dock" aria-label="Folding instructions">
    <div class="ux-readout" aria-live="polite" aria-atomic="true"><div class="ux-step-label" id="ux-step-label"></div><h2 id="ux-title"></h2><p id="ux-instruction"></p></div>
    <div class="ux-actions"><button class="ux-button" data-act="prev">Previous</button><button class="ux-button ux-primary" data-act="begin">Start folding</button><button class="ux-button ux-primary" data-act="next">Next fold</button><button class="ux-text" data-act="play">Play folds</button></div>
    </section>`;
}
function title(p: Preset) {
  return `<div class="ux-title"><h1>${esc(p.name)}</h1>${facts(p)}</div>`;
}
export function renderLayout(layout: Layout, p: Preset) {
  document.body.dataset.layout = layout;
  const browsing = catalogOnly(layout);
  document.body.dataset.panel = browsing ? "library" : "figure";
  navigation(layout, p, browsing);
  if (browsing) {
    return `<div class="ux-collection"><h1>Shape library</h1>${presetShelf("")}</div>`;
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
    return `<div class="ux-bench"><div class="ux-rail">${presetShelf()}</div>${content}</div>`;
  return content;
}
export function updateLayoutStep(p: Preset, step: number, inspecting: boolean) {
  const label = document.getElementById("ux-step-label");
  const heading = document.getElementById("ux-title");
  const instruction = document.getElementById("ux-instruction");
  if (!label || !heading || !instruction) return;
  const overview = !inspecting;
  const end = step === p.steps.length;
  const move = p.figure.moves[step - 1];
  label.textContent = overview
    ? "Finished figure"
    : step === 0
      ? "Starting position"
      : `Fold ${step} of ${p.steps.length} · ${p.codes[step - 1]}`;
  heading.textContent = overview
    ? p.credit
      ? `Fold by ${p.credit}`
      : "Wolter collection"
    : step === 0
      ? "Straighten the snake"
      : `Hold wedge ${move.joint}`;
  instruction.textContent = overview
    ? ""
    : step === 0
      ? "Lay the snake flat. Count wedges from the end you hold."
      : `Look from the moving tail toward the held wedge. Turn the tail ${Math.abs(move.clicks) * 90}° ${move.clicks > 0 ? "counterclockwise" : "clockwise"}.`;
  const buttons =
    document.querySelectorAll<HTMLButtonElement>(".ux-actions button");
  for (const b of buttons) {
    const action = b.dataset.act;
    if (action === "begin") {
      b.hidden = !(overview || end);
      b.textContent = overview ? "Start folding" : "Start again";
    } else if (action === "play") {
      b.hidden = overview || end;
    } else {
      b.hidden = overview || (action === "next" && end);
    }
  }
  document
    .querySelector(".ux-dock")
    ?.toggleAttribute("data-overview", overview);
  revealCurrentFold();
}

export function revealCurrentFold() {
  const row = document.querySelector<HTMLElement>(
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
