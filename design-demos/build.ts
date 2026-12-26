import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import {
  catalogText,
  compileCatalog,
  compileCubidiCatalog,
  compileHolenCatalog,
} from "../scripts/build-catalog";
import { geometryCatalog } from "../scripts/geometry-catalog";

const dir = import.meta.dir;
const geometry = Bun.argv.includes("--geometry");
const dist = join(dir, geometry ? "build-geometry" : "build");
const catalog = geometry
  ? [...geometryCatalog(), ...compileCubidiCatalog()]
  : [
      ...compileCatalog(await catalogText()),
      ...compileCubidiCatalog(),
      ...compileHolenCatalog(),
    ];
const referencePhoto = geometry
  ? ""
  : await Bun.file(join(dir, "assets/reef2027.jpg"))
      .image()
      .resize(360)
      .webp({ quality: 90 })
      .dataurl();
const result = await Bun.build({
  entrypoints: [
    join(dir, "standalone.ts"),
    join(dir, "theme.ts"),
    ...(geometry ? [join(dir, "embed.ts")] : []),
  ],
  target: "browser",
  // The studio draws on a 2D canvas. Use Three's core entry to skip WebGL shaders.
  plugins: [
    {
      name: "three-core",
      setup(build) {
        const path = Bun.resolveSync("three/src/Three.Core.js", dir);
        build.onResolve({ filter: /^three$/ }, () => ({ path }));
      },
    },
  ],
  define: {
    FOLD_CATALOG: JSON.stringify(catalog),
    GEOMETRY_EDITION: JSON.stringify(geometry),
    REFERENCE_PHOTO: JSON.stringify(referencePhoto),
  },
  minify: true,
});
if (!result.success) throw Error(result.logs.join("\n"));
async function script(name: string) {
  const bundle = result.outputs.find((output) =>
    output.path.endsWith(`/${name}.js`),
  );
  if (!bundle) throw Error(`Missing browser bundle for ${name}.`);
  return (await bundle.text()).replace(/<\/script/gi, "<\\/script");
}
const theme = await script("theme");
const player = await script("standalone");
const threeLicense = await Bun.file(
  join(dir, "../node_modules/three/LICENSE"),
).text();
let css = "";
for (const [file, family, licenseFile, stretch] of [
  ["archivo", "Archivo Variable", "Archivo-LICENSE", "font-stretch:62% 125%;"],
  ["recursive", "Recursive Variable", "Recursive-LICENSE", ""],
]) {
  const bytes = await Bun.file(
    join(dir, "assets", `${file}.woff2`),
  ).arrayBuffer();
  const license = await Bun.file(join(dir, "assets", licenseFile)).text();
  css += `/* ${license.replaceAll("*/", "")} */\n@font-face{font-family:"${family}";font-weight:100 1000;${stretch}font-display:swap;src:url(data:font/woff2;base64,${Buffer.from(bytes).toString("base64")}) format("woff2")}\n`;
}
const styles = (
  await Promise.all(
    ["style.css", "layouts.css", "fullscreen.css"].map((file) =>
      Bun.file(join(dir, file)).text(),
    ),
  )
).join("\n");
css += styles;
if (geometry) {
  // The host supplies the two typefaces. Keep all selectors within this player.
  const embed = join(dist, "embed");
  await mkdir(embed, { recursive: true });
  await Bun.write(
    join(embed, "index.js"),
    `/*! ${threeLicense} */\n${await script("embed")}`,
  );
  await Bun.write(
    join(embed, "style.css"),
    styles
      .replaceAll(":root", ".snake-fold")
      .replace(/^(\s*)(?:body|html)\b/gm, "$1.snake-fold") +
      "\n.snake-fold { background: transparent; }\n",
  );
}
const navigation = [
  ["studio", "Fold studio"],
  ["guide", "Fold guide"],
];
await mkdir(dist, { recursive: true });
await rm(join(dist, "cobra-sam-v1.glb"), { force: true });
for (const [file, mode, title] of [
  ["index", "studio", "Fold studio"],
  ["studio", "studio", "Fold studio"],
  ["guide", "guide", "Fold guide"],
  ...(geometry ? [] : [["lengths", "lengths", "Single-view archive"]]),
]) {
  const nav = navigation
    .map(
      ([id, label]) =>
        `<a href="${id}.html"${id === mode ? ' aria-current="page"' : ""}>${label}</a>`,
    )
    .join("");
  await Bun.write(
    join(dist, `${file}.html`),
    `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark"><meta name="description" content="Explore Rubik’s Snake figures in 3D and follow each fold on your own puzzle.">
<title>${title} · Snake Fold</title><script>${theme}</script><style>${css}</style></head>
<body data-direction="${mode}"><header><a class="brand" style="text-decoration:none" href="index.html"><i aria-hidden="true"></i>Snake Fold</a><nav aria-label="Puzzle player">${nav}</nav></header>
<main><noscript>Enable JavaScript to browse the shape library and play the folds.</noscript></main>
<script type="module">/*! ${threeLicense} */\n${player}</script></body></html>`,
  );
}
console.log(`Built ${catalog.length} figures in ${dist}.`);
