import { Matrix4 } from "three";
import cobra from "../examples/cobra-conversion/folds.json";
import ball from "../examples/multiview/ball.json";
import duck from "../examples/multiview/duck.json";
import ring from "../examples/multiview/ring.json";
import longSwan from "../examples/multiview/swan-long.json";
import raisedSwan from "../examples/multiview/swan-raised.json";
import {
  registrationMatrix,
  type SolidTarget,
  solveViews,
  type Views,
} from "../src/multiview";

const subjects = {
  ball: {
    name: "Hollow ball",
    target: ball,
    length: 24,
    angle: -0.3,
    yaw: 0.63,
    pitch: -0.42,
  },
  duck: {
    name: "Duck",
    target: duck,
    length: 24,
    angle: 0.768,
    yaw: 0.34,
    pitch: 0.428,
  },
  swan: {
    name: "Swan",
    target: raisedSwan,
    length: 24,
    angle: 3.962,
    yaw: 0.515,
    pitch: -0.175,
  },
  ring: {
    name: "Diamond ring",
    target: ring,
    length: 12,
    angle: 0,
    yaw: 0.38,
    pitch: 0.26,
  },
};
export const catalogStudies = [
  {
    id: "study-ring",
    study: "ring",
    name: subjects.ring.name,
    length: subjects.ring.length,
    tags: ["Geometry"],
  },
  ...cobra.solutions.map(({ length }) => ({
    id: `study-cobra-${length}`,
    study: "cobra",
    name: "Cobra reconstruction",
    length,
    tags: ["Animals"],
  })),
];

export function openStudy(id: string | null, wedges?: string | null) {
  if (id === "cobra") {
    const fit =
      cobra.solutions.find((s) => s.length === Number(wedges)) ??
      cobra.solutions.reduce((a, b) => (a.quality > b.quality ? a : b));
    const { front, side, top } = fit.scores;
    return {
      key: "cobra",
      name: "Cobra",
      longNeck: false,
      fit,
      bounds: cobra.bounds,
      target: cobra.target,
      scores: fit.scores,
      rotation: new Matrix4().extractRotation(
        new Matrix4().fromArray(fit.transform),
      ),
      figure: {
        length: fit.length,
        moves: fit.moves,
        angle: 0,
        view: { yaw: -0.32, pitch: 0.48 },
        score: Math.min(front, side, top),
      },
    };
  }
  const longNeck = id === "swan-long";
  const key = longNeck
    ? "swan"
    : id === "swan" || id === "ring" || id === "ball"
      ? id
      : "duck";
  const subject = subjects[key];
  const { length, angle, yaw, pitch } = subject;
  const name = longNeck ? "Long-necked swan" : subject.name;
  const target = longNeck ? longSwan : subject.target;
  // No example includes moves. Camera presets only orient the finished display.
  const result = solveViews(target as SolidTarget, length);
  if (result.status !== "solved")
    throw Error("Could not recover the reference shape.");
  const { moves, registration, scores } = result.solution;
  return {
    key,
    longNeck,
    name,
    target,
    scores,
    rotation: registrationMatrix(registration),
    figure: {
      length,
      moves,
      angle,
      view: { yaw, pitch },
      score: Math.min(scores.front, scores.side, scores.top),
    },
  };
}
type Study = ReturnType<typeof openStudy>;
const tri = [
  "0,1 1,1 .5,.5",
  "1,0 1,1 .5,.5",
  "0,0 1,0 .5,.5",
  "0,0 0,1 .5,.5",
];
function miniature(view: keyof Views, rows: string[], span: number) {
  const width = rows[0].length,
    height = rows.length;
  const patches = rows
    .flatMap((row, y) =>
      row.split("").flatMap((hex, x) => {
        const bits = parseInt(hex, 16);
        if (!bits) return [];
        return (
          '<g transform="translate(' +
          x +
          " " +
          y +
          ')">' +
          tri
            .map((points, i) =>
              bits & (1 << i) ? `<polygon points="${points}"/>` : "",
            )
            .join("") +
          "</g>"
        );
      }),
    )
    .join("");
  return (
    '<svg aria-hidden="true" viewBox="' +
    [(width - span) / 2, (height - span) / 2, span, span].join(" ") +
    '" fill="currentColor">' +
    // The target grid stores +Z upward. Looking down from +Y with +X right
    // puts +Z at the bottom of the screen.
    (view === "top"
      ? `<g transform="translate(0 ${height}) scale(1 -1)">${patches}</g>`
      : patches) +
    "</svg>"
  );
}
export function studyPanel(study: Study) {
  function figureHref(id: string) {
    const url = new URL(location.href);
    url.searchParams.delete("figure");
    url.searchParams.delete("wedges");
    url.searchParams.set("study", id);
    return url.pathname + url.search;
  }
  const links = Object.entries({ ...subjects, cobra: { name: "Cobra" } })
    .map(([id, s]) => {
      return (
        '<a class="btn" ' +
        (id === study.key ? 'aria-current="true"' : "") +
        ' href="' +
        figureHref(id) +
        '">' +
        s.name +
        "</a>"
      );
    })
    .join("");
  const names = ["front", "side", "top"] as const;
  const cards = names
    .map(
      (key: keyof Views) =>
        '<button class="view-card" data-view="' +
        key +
        '" aria-label="Show ' +
        key +
        ' view">' +
        miniature(
          key,
          study.target.views[key],
          Math.max(...study.target.dimensions) + 1,
        ) +
        "<span>" +
        key +
        (study.fit ? ` ${Math.round(100 * study.scores[key])}%` : "") +
        "</span></button>",
    )
    .join("");
  return (
    '<h3>Reference views</h3><div class="view-cards">' +
    cards +
    '</div><button class="btn" data-view="home">Reset view</button>' +
    (study.key === "swan"
      ? ' <button class="btn" data-view="base">Rest on base</button>'
      : "") +
    '<div class="study-subjects">' +
    links +
    "</div>" +
    (study.fit
      ? '<div class="study-subjects" aria-label="Snake length">' +
        cobra.solutions
          .map((s) => {
            const u = new URL(figureHref("cobra"), location.href);
            u.searchParams.set("wedges", String(s.length));
            return (
              '<a class="btn" ' +
              (s.length === study.figure.length ? 'aria-current="true"' : "") +
              ' href="' +
              u.pathname +
              u.search +
              '">' +
              s.length +
              " wedges</a>"
            );
          })
          .join("") +
        '</div><p class="small" role="status" id="mesh-status"></p><p class="small">3D overlap is ' +
        Math.round(100 * study.fit.scores.volume) +
        "% against the filled target and " +
        Math.round(100 * study.fit.nativeVolume) +
        "% against the original scan occupancy. Overlay shows the original mesh in amber.</p>"
      : study.key === "ball"
        ? '<p class="small">Six square faces and twelve beveled edges around an empty center. The search fits the full solid.</p>'
        : study.key === "ring"
          ? '<p class="small">Target defined by two concentric diamonds and a fixed thickness.</p>'
          : study.key === "swan"
            ? study.longNeck
              ? `<p class="small">The neck rises straight from the breast to a short bill. <a href="${figureHref("swan")}">View the single-wedge variation</a></p>`
              : `<p class="small">One wedge moves from beneath the body to the bill. <a href="${figureHref("swan-long")}">Try the longer neck</a></p>`
            : '<p class="small">Reference geometry from a documented 24-wedge fold. <a href="https://thomas-wolter.de/rubik_manuals_en.html" target="_blank" rel="noreferrer">Folding manual catalog</a></p>')
  );
}
