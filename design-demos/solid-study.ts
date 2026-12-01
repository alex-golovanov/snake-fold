import ball from "../examples/multiview/ball.json";
import duck from "../examples/multiview/duck.json";
import ring from "../examples/multiview/ring.json";
import swan from "../examples/multiview/swan.json";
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
    target: swan,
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
export function openStudy(id: string | null) {
  const key = id === "swan" || id === "ring" || id === "ball" ? id : "duck";
  const { name, target, length, angle, yaw, pitch } = subjects[key];
  // No example includes moves. Camera presets only orient the finished display.
  const result = solveViews(target as SolidTarget, length);
  if (result.status !== "solved")
    throw Error("Could not recover the reference shape.");
  const { moves, registration, scores } = result.solution;
  return {
    key,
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
              bits & (1 << i) ? '<polygon points="' + points + '"/>' : "",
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
    (view === "top" ? `<g transform="translate(0 ${height}) scale(1 -1)">${patches}</g>` : patches) +
    "</svg>"
  );
}
export function studyPanel(study: Study) {
  const links = Object.entries(subjects)
    .map(([id, s]) => {
      const url = new URL(location.href);
      url.searchParams.set("figure", id);
      return (
        '<a class="btn" ' +
        (id === study.key ? 'aria-current="true"' : "") +
        ' href="' +
        url.pathname +
        url.search +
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
        "</span></button>",
    )
    .join("");
  return (
    '<h3>Reference views</h3><div class="view-cards">' +
    cards +
    '</div><button class="btn" data-view="home">Reset view</button><div class="study-subjects">' +
    links +
    "</div>" +
    (study.key === "ball"
      ? '<p class="small">Six square faces and twelve beveled edges around an empty center. The search fits the full solid.</p>'
      : study.key === "ring"
        ? '<p class="small">Target defined by two concentric diamonds and a fixed thickness.</p>'
        : '<p class="small">Reference geometry from a documented 24-wedge fold. <a href="https://thomas-wolter.de/rubik_manuals_en.html" target="_blank" rel="noreferrer">Folding manual catalog</a></p>')
  );
}
