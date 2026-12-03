import { difficulty } from "../src/catalog";
import { poseAt } from "../src/mechanism";
import { stepInstruction } from "../src/playback";
import type { Figure } from "../src/solver";
import seahorse from "./assets/seahorse.json";
import swan from "./assets/swan.json";
import { enableFoldingScreen } from "./fullscreen";

declare const REFERENCE_PHOTO: string;

import {
  readLayout,
  renderLayout,
  revealCurrentFold,
  updateLayoutStep,
} from "./layouts";
import { type Layer, meshComparison } from "./mesh-comparison";
import { drawSnake } from "./model";
import { bindOrbit, orientation, restingSwan } from "./orbit";
import {
  catalogQueryKeys,
  escapeText,
  libraryHref,
  notationDetails,
  paintThumbnails,
  presetHref,
  presetShelf,
  selectedPreset,
  showCatalog,
  updateCatalog,
} from "./presets";
import { openStudy, studyPanel } from "./solid-study";

import { foldTransport, updatePlayButton } from "./transport";

function playerRoot() {
  const el = document.querySelector("main");
  if (!el) throw Error("The player requires a main element.");
  return el;
}
const main = playerRoot();
const mode = document.body.dataset.direction;
const params = new URL(location.href).searchParams;
for (const link of document.querySelectorAll<HTMLAnchorElement>("header a")) {
  const url = new URL(link.href);
  for (const key of [
    "preview",
    "preset",
    "figure",
    "study",
    "subject",
    "wedges",
    ...catalogQueryKeys,
  ]) {
    for (const value of params.getAll(key)) url.searchParams.append(key, value);
  }
  link.href = url.href;
}
const showSwan = params.get("subject") === "swan";
const preset =
  mode === "studio" || mode === "guide" ? selectedPreset(params) : undefined;
const layout =
  mode === "studio" && preset ? readLayout(params.get("layout")) : undefined;
const study =
  !preset &&
  (mode === "studio" || mode === "guide") &&
  !["seahorse", "swan"].includes(params.get("subject") ?? "")
    ? openStudy(
        params.get("study") ??
          (params.get("figure") === "cobra-scan"
            ? "cobra"
            : params.get("figure")),
        params.get("wedges"),
      )
    : null;
if (study) {
  const library = document.createElement("a");
  library.href = libraryHref(location.search);
  library.textContent = "Browse shapes";
  document.querySelector("header nav")?.append(library);
}
const data = showSwan ? swan : seahorse;
const subject = preset?.name ?? study?.name ?? (showSwan ? "Swan" : "Seahorse");
const studies: Figure[] = study ? [study.figure] : data.figures;
const figs = preset ? [preset.figure] : studies;
const creditUrl = "https://commons.wikimedia.org/wiki/File:Hippocampus.jpg";
function referencePanel() {
  if (study) return studyPanel(study);
  const mask =
    '<canvas data-target aria-label="' +
    subject +
    ' target silhouette"></canvas>';
  if (showSwan)
    return (
      '<h3>Reference silhouette</h3><div class="reference">' +
      mask +
      '</div><div><strong>Swan</strong><p class="small">Side view</p></div>'
    );
  return `<h3>Reference photograph</h3><div class="reference photo-pair"><a href="${creditUrl}" target="_blank" rel="noreferrer"><img src="${REFERENCE_PHOTO}" alt="Golden seahorse with a long snout and curled tail in the Gulf of Aqaba"></a>${mask}</div><div><strong>Seahorse</strong><p class="small"><a href="${creditUrl}" target="_blank" rel="noreferrer">Mohammed Al Momany · NOAA collection</a></p></div>`;
}
let fig =
  figs.find((f) => f.length === Number(params.get("wedges"))) ??
  figs.find((f) => f.length === 24) ??
  figs[0];
let step =
  mode === "guide"
    ? preset
      ? 0
      : Math.max(1, fig.moves.length - 1)
    : fig.moves.length;
let t = step;
let inspecting = mode === "guide";
if (
  mode !== "lengths" &&
  params.get("panel") !== "library" &&
  params.has("step")
) {
  const initial = Number(params.get("step"));
  if (
    Number.isInteger(initial) &&
    initial >= 0 &&
    initial <= fig.moves.length
  ) {
    step = t = initial;
    inspecting = true;
  }
}
let frame = 0,
  playing = false,
  animating = false;
const zoomLevels = new Map<number, number>();
function zoomBy(length: number, factor: number) {
  zoomLevels.set(
    length,
    Math.min(5, Math.max(0.5, (zoomLevels.get(length) ?? 1) * factor)),
  );
  paint();
}
const cameras = new Map(
  figs.map((f) => [f.length, orientation(f.angle, f.view)]),
);
const byId = (id: string) => document.getElementById(id);
function target(canvas: HTMLCanvasElement) {
  canvas.width = 48;
  canvas.height = 48;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = getComputedStyle(document.documentElement)
    .getPropertyValue("--fg")
    .trim();
  data.mask.forEach((v, i) => {
    if (v) ctx.fillRect(i % 48, Math.floor(i / 48), 1, 1);
  });
}

function currentFoldPage() {
  const url = new URL(location.href);
  if (inspecting) url.searchParams.set("step", String(step));
  if (!preset) url.searchParams.set("wedges", String(fig.length));
  return url;
}
function stage(n: number, caption: string) {
  return (
    '<div class="stage"><div class="cap"><span class="tag">' +
    escapeText(caption) +
    "</span></div>" +
    (study?.fit && mode === "studio"
      ? '<div class="study-subjects mesh-layers" aria-label="Compare geometry"><button class="btn" data-layer="fold" aria-pressed="true">Fold</button><button class="btn" data-layer="mesh" aria-pressed="false">SAM mesh</button><button class="btn" data-layer="overlay" aria-pressed="false">Overlay</button></div>'
      : "") +
    '<canvas tabindex="0" data-len="' +
    n +
    '" aria-label="Rotate the ' +
    n +
    '-wedge model with arrow keys. Press Q or E to roll. Hold Shift for one-degree keyboard turns."></canvas><span class="hint">Drag to rotate · Drag around the edge to roll</span>' +
    (mode === "lengths" ? "" : foldTransport()) +
    "</div>"
  );
}
const sizes = () =>
  '<div class="sizes" aria-label="Snake length">' +
  figs
    .map(
      (f) =>
        '<button data-size="' +
        f.length +
        '" aria-pressed="' +
        (fig === f) +
        '">' +
        f.length +
        "</button>",
    )
    .join("") +
  "</div>";
let layer: Layer = "fold";
let comparison: ReturnType<typeof meshComparison> | undefined;
let graphicsUnavailable = false;
let comparisonAttempt = 0;
function meshStatus(text: string) {
  const el = byId("mesh-status");
  if (el) el.textContent = text;
}
function paint() {
  for (const canvas of main.querySelectorAll<HTMLCanvasElement>(
    "canvas[data-len]",
  )) {
    const n = Number(canvas.dataset.len);
    const f = figs.find((x) => x.length === n);
    const camera = cameras.get(n);
    if (!f || !camera) continue;
    const mark = n === fig.length ? t : f.moves.length;
    const active =
      n === fig.length &&
      (mark !== f.moves.length || mode === "guide" || (layout && inspecting))
        ? mark > 0
          ? (f.moves[Math.ceil(mark) - 1]?.joint ?? 0)
          : 0
        : 0;
    const poses = poseAt(n, f.moves, mark);
    if (study?.fit && !graphicsUnavailable) {
      try {
        comparison ??= meshComparison(
          canvas,
          n,
          study.fit.transform,
          study.bounds,
          paint,
          meshStatus,
        );
        comparison(
          poses,
          camera,
          active,
          layer,
          mark === f.moves.length,
          comparisonAttempt,
          zoomLevels.get(n) ?? 1,
        );
        continue;
      } catch {
        graphicsUnavailable = true;
        meshStatus(
          "This browser could not draw the WebGL comparison. The fold player is available below.",
        );
        for (const b of main.querySelectorAll<HTMLButtonElement>(
          "[data-layer]",
        ))
          b.disabled = true;
        // A canvas with a WebGL context cannot provide a 2D context.
        const replacement = canvas.cloneNode(false) as HTMLCanvasElement;
        canvas.replaceWith(replacement);
        bindOrbit(replacement, camera, paint, {
          zoomBy: (factor) => zoomBy(n, factor),
        });
        paint();
        return;
      }
    }
    if (study)
      for (const p of poses) {
        p.origin.applyMatrix4(study.rotation);
        for (const axis of [p.x, p.y, p.z]) axis.applyMatrix4(study.rotation);
      }
    drawSnake(canvas, poses, camera, {
      active,
      markHinge: Boolean(preset),
      zoom: zoomLevels.get(n) ?? 1,
    });
  }
  for (const c of main.querySelectorAll<HTMLCanvasElement>("[data-target]"))
    target(c);
}
function details() {
  const standalone = main.querySelector<HTMLAnchorElement>(
    ".fold-screen-bar a:not([hidden])",
  );
  if (standalone) standalone.href = currentFoldPage().href;
  const base = main.querySelector<HTMLButtonElement>('[data-view="base"]');
  if (base) base.disabled = step !== fig.moves.length;
  const m = fig.moves[Math.max(0, step - 1)];
  const count = byId("count");
  if (count)
    count.textContent =
      step === fig.moves.length
        ? "Finished figure"
        : step === 0
          ? "Straight starting position"
          : `Fold ${step} of ${fig.moves.length}`;
  const instruction = byId("instruction");
  if (instruction)
    instruction.textContent =
      step === 0
        ? "Start with a straight snake. Count wedges from the held end."
        : preset && !inspecting
          ? "Replay from straight or choose a bend below."
          : stepInstruction(m);
  const current = byId("move-code");
  if (current)
    current.textContent =
      preset && step > 0 && inspecting
        ? preset.codes[step - 1] +
          " · Joint " +
          m.joint +
          " · " +
          90 * Math.abs(m.clicks) +
          "°"
        : "";

  const guideCount = byId("guide-count");
  if (guideCount)
    guideCount.textContent =
      step === 0
        ? `${subject} · ${fig.moves.length} folds`
        : `${subject} · Fold ${step} of ${fig.moves.length}`;
  const guideTitle = byId("guide-title");
  const guideCopy = byId("guide-copy");
  if (guideTitle && guideCopy) {
    guideTitle.innerHTML =
      step === 0
        ? "Straighten the snake."
        : `Hold <span>wedge ${m.joint}.</span>`;
    guideCopy.textContent =
      step === 0
        ? "Count from the held end. Advance one fold to begin."
        : (preset
            ? "The joint is between wedges " +
              m.joint +
              " and " +
              (m.joint + 1) +
              ". "
            : "") +
          stepInstruction(m).split(". ")[1] +
          " Look down the joint from the moving tail toward the held wedge.";
  }
  for (const el of main.querySelectorAll<HTMLButtonElement>("[data-act]")) {
    const a = el.dataset.act;
    el.disabled =
      (a === "begin" && inspecting && step === 0) ||
      (a === "prev" && (step === 0 || (!!layout && !inspecting))) ||
      (a === "next" && step === fig.moves.length);
    if (a === "play") updatePlayButton(el, playing, step === fig.moves.length);
  }
  for (const b of main.querySelectorAll("[data-step]")) {
    if ((!preset || inspecting) && Number(b.getAttribute("data-step")) === step)
      b.setAttribute("aria-current", "step");
    else b.removeAttribute("aria-current");
  }
  const scrub = byId("scrub") as HTMLInputElement | null;
  if (scrub) scrub.value = String(step);
  if (layout && preset) {
    updateLayoutStep(preset, step, inspecting);
    if (inspecting && document.body.dataset.panel === "figure") {
      const url = new URL(location.href);
      if (url.searchParams.get("step") !== String(step)) {
        url.searchParams.set("step", String(step));
        history.replaceState(null, "", url);
        for (const link of document.querySelectorAll<HTMLAnchorElement>(
          "header a",
        )) {
          const next = new URL(link.href);
          next.searchParams.set("step", String(step));
          link.href = next.href;
        }
      }
    }
  }
}
function render() {
  const small =
    (preset ? '<span class="move-code" id="move-code"></span>' : "") +
    '<p class="note" id="instruction"></p>';
  const bar =
    '<div class="player"><div><strong id="count"></strong>' +
    small +
    "</div>" +
    (mode === "lengths" ? foldTransport(false) : "") +
    '</div><input id="scrub" class="scrub" aria-label="Fold position" type="range" min="0" max="' +
    fig.moves.length +
    '">';
  if (layout && preset) {
    main.innerHTML = renderLayout(layout, preset);
    main
      .querySelector(".ux-sequence")
      ?.addEventListener("toggle", revealCurrentFold);
  } else if (mode === "studio" && preset) {
    const sourceLabel = preset.credit
      ? `Fold by ${preset.credit}`
      : "Wolter collection";
    const sequence =
      '<div class="move-strip" role="group" aria-label="Jump to a bend">' +
      preset.codes
        .map(
          (code, i) =>
            '<button data-step="' +
            (i + 1) +
            '" aria-label="Bend ' +
            (i + 1) +
            ", " +
            code +
            ", joint " +
            fig.moves[i].joint +
            '">' +
            code +
            "</button>",
        )
        .join("") +
      "</div>";
    const level = difficulty(preset.collection);
    main.innerHTML =
      '<div class="top studio-title"><h1>Fold studio</h1></div><div class="preset-work"><section aria-label="Fold player">' +
      '<div class="figure-heading"><div><h2>' +
      escapeText(subject) +
      "</h2><p>" +
      fig.length +
      " wedges · " +
      fig.moves.length +
      " bends</p></div><span>" +
      escapeText(preset.tags.join(" · ")) +
      (level === "Unrated" ? "" : ` · ${level}`) +
      "</span></div>" +
      stage(fig.length, subject) +
      bar +
      sequence +
      '<div class="preset-meta"><a class="btn" data-guide-link href="' +
      escapeText(presetHref("guide.html", preset.id, location.search)) +
      '">Open folding guide →</a><a href="' +
      preset.source +
      '" target="_blank" rel="noreferrer">' +
      escapeText(sourceLabel) +
      " ↗</a></div>" +
      notationDetails(preset) +
      "</section>" +
      presetShelf() +
      "</div>";
  } else if (mode === "studio") {
    main.innerHTML =
      '<div class="top"><div><h1>Fold studio</h1><p class="sub">' +
      (study
        ? "Rotate the finished figure or replay it from a straight snake."
        : "Match a reference silhouette, then learn the folds.") +
      '</p></div></div><div class="work">' +
      stage(fig.length, `${subject} · ${fig.length} wedges`) +
      '<aside class="side">' +
      referencePanel() +
      (study
        ? ""
        : '<div class="size-control"><label class="small">Snake length in wedges</label>' +
          sizes() +
          "</div>") +
      '<div class="stats"><div><b>' +
      Math.round(
        (studies.find((f) => f.length === fig.length)?.score ?? 0) * 100,
      ) +
      '%</b><span class="small">' +
      (study ? "Lowest view match" : "Outline overlap") +
      "</span></div><div><b>" +
      fig.moves.length +
      '</b><span class="small">Folds</span></div></div></aside></div>' +
      bar;
  } else if (mode === "guide") {
    main.innerHTML =
      '<div class="guide"><aside><div class="counter" id="guide-count"></div><h1 id="guide-title"></h1><span class="move-code" id="move-code"></span><p class="sub" id="guide-copy"></p>' +
      "</aside>" +
      stage(fig.length, "Held wedge in amber") +
      '</div><div class="instructions" aria-label="Jump to fold">' +
      fig.moves
        .map(
          (m, i) =>
            '<button data-step="' +
            (i + 1) +
            '"><b>Fold ' +
            (i + 1) +
            "</b>" +
            (preset ? `${preset.codes[i]} · Joint ` : "Wedge ") +
            m.joint +
            "</button>",
        )
        .join("") +
      "</div>";
    if (preset) main.insertAdjacentHTML("beforeend", notationDetails(preset));
  } else {
    main.innerHTML =
      '<div class="top"><div><h1 class="comparison-title">One ' +
      subject.toLowerCase() +
      ', two lengths.</h1><p class="sub">Compare the best outline each search found. Select a figure to replay its folds.</p></div><div class="target-line"><canvas data-target aria-label="Reference outline"></canvas><span class="small">Reference<br><strong>' +
      subject +
      '</strong></span></div></div><div class="compare">' +
      [24, 48]
        .map((n) => {
          const f = studies.find((x) => x.length === n);
          if (!f) throw Error(`Missing archived study for ${n} wedges.`);
          return (
            '<article class="' +
            (fig === f ? "focused" : "") +
            '"><div><h2>' +
            n +
            ' wedges</h2><span class="small">' +
            f.moves.length +
            " folds</span></div>" +
            stage(n, "Side study") +
            "<footer><span><b>" +
            Math.round(100 * f.score) +
            '%</b> outline overlap</span><button class="btn" data-size="' +
            n +
            '" aria-pressed="' +
            (fig === f) +
            '">' +
            (fig === f ? "Selected" : "Select figure") +
            "</button></footer></article>"
          );
        })
        .join("") +
      "</div>" +
      bar;
  }
  if (mode === "studio" || mode === "guide") {
    enableFoldingScreen(main, subject, paint, currentFoldPage);
  }
  details();
  paint();
  attachOrbit();
  if (preset) showCatalog(main, preset);
}
function stop() {
  cancelAnimationFrame(frame);
  playing = false;
  animating = false;
}
function foldLayer() {
  layer = "fold";
  for (const b of main.querySelectorAll<HTMLButtonElement>("[data-layer]"))
    b.setAttribute("aria-pressed", String(b.dataset.layer === "fold"));
}
function toStep(next: number, autoplay = false) {
  inspecting = true;
  foldLayer();
  stop();
  playing = autoplay;
  const from = t;
  step = Math.max(0, Math.min(fig.moves.length, next));
  details();
  const start = performance.now(),
    duration = matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : Math.min(850, Math.abs(step - from) * 560);
  animating = true;
  const animate = (now: number) => {
    const u = duration ? Math.min(1, (now - start) / duration) : 1;
    t = from + (step - from) * u * u * (3 - 2 * u);
    paint();
    if (u < 1) {
      frame = requestAnimationFrame(animate);
      return;
    }
    animating = false;
    t = step;
    if (playing && step < fig.moves.length) {
      const ended = performance.now();
      const wait = (clock: number) => {
        if (clock - ended > 650) toStep(step + 1, true);
        else frame = requestAnimationFrame(wait);
      };
      frame = requestAnimationFrame(wait);
    } else {
      playing = false;
      details();
    }
  };
  frame = requestAnimationFrame(animate);
}
main.addEventListener("click", (event) => {
  const button = (event.target as Element).closest("button");
  if (!button) return;
  if (
    preset &&
    (button.dataset.page || button.hasAttribute("data-clear-filters"))
  ) {
    updateCatalog(
      main,
      preset,
      button.dataset.page ? "page" : "clear",
      button.dataset.page ?? "",
    );
    return;
  }
  if (button.dataset.layer && study?.fit) {
    stop();
    step = t = fig.moves.length;
    layer = button.dataset.layer as Layer;
    comparisonAttempt++;
    if (layer === "fold") meshStatus("");
    for (const b of main.querySelectorAll<HTMLButtonElement>("[data-layer]"))
      b.setAttribute("aria-pressed", String(b === button));
    details();
    paint();
    return;
  }
  if (button.dataset.view && study) {
    const view = button.dataset.view;
    const c = cameras.get(fig.length);
    if (!c) return;
    if (view === "home") {
      zoomLevels.delete(fig.length);
      c.copy(orientation(study.figure.angle, study.figure.view));
    } else if (view === "base") c.copy(restingSwan);
    else
      c.copy(
        orientation(0, {
          yaw: view === "side" ? Math.PI / 2 : 0,
          pitch: view === "top" ? Math.PI / 2 : 0,
        }),
      );
    paint();
    return;
  }
  if (button.dataset.size) {
    stop();
    const selected = figs.find((f) => f.length === Number(button.dataset.size));
    if (!selected) return;
    fig = selected;
    step = t = fig.moves.length;
    render();
    return;
  }
  if (button.dataset.step) {
    toStep(Number(button.dataset.step));
    return;
  }
  const a = button.dataset.act;
  if (a === "begin") {
    stop();
    foldLayer();
    inspecting = true;
    step = t = 0;
    details();
    paint();
    main
      .querySelector<HTMLButtonElement>('[data-act="next"]')
      ?.focus({ preventScroll: true });
  } else if (a === "zoom-in" || a === "zoom-out") {
    zoomBy(fig.length, a === "zoom-in" ? 1.25 : 0.8);
  } else if (a === "home-view") {
    zoomLevels.delete(fig.length);
    cameras.get(fig.length)?.copy(orientation(fig.angle, fig.view));
    paint();
  } else if (a === "play") {
    if (playing) {
      stop();
      step = Math.round(t);
      t = step;
      details();
      paint();
      return;
    }
    if (step === fig.moves.length) {
      step = t = 0;
      paint();
    }
    toStep(step + 1, true);
  } else if (a === "prev" || a === "next")
    toStep(step + (a === "prev" ? -1 : 1));
});
main.addEventListener("input", (e) => {
  const input = e.target as HTMLInputElement | HTMLSelectElement;
  if (preset && input.dataset.filter) {
    updateCatalog(main, preset, input.dataset.filter, input.value);
    return;
  }
  if (input.id === "scrub") {
    inspecting = true;
    foldLayer();
    stop();
    step = t = Number(input.value);
    details();
    paint();
  }
});
function attachOrbit() {
  for (const c of main.querySelectorAll<HTMLCanvasElement>(
    "canvas[data-len]",
  )) {
    const n = Number(c.dataset.len);
    const camera = cameras.get(n);
    if (camera)
      bindOrbit(c, camera, paint, { zoomBy: (factor) => zoomBy(n, factor) });
  }
}
new ResizeObserver(() => {
  if (!animating) paint();
  if (preset) paintThumbnails(main);
}).observe(main);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", paint);
render();
document.fonts.ready.then(paint);
new MutationObserver(paint).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["data-theme"],
});
