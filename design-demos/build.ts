import { copyFile, mkdir } from "node:fs/promises";
import { join } from "node:path";

import { catalogText, compileCatalog } from "../scripts/build-catalog";

const catalog = compileCatalog(await catalogText());
const dir = import.meta.dir,
  dist = join(dir, "build");
await mkdir(dist, { recursive: true });
await copyFile(
  join(dir, "../examples/cobra-conversion/cobra-sam-v1.glb"),
  join(dist, "cobra-sam-v1.glb"),
);
const result = await Bun.build({
  entrypoints: [join(dir, "player.ts")],
  target: "browser",
  define: {
    FOLD_CATALOG: JSON.stringify(catalog),
    REFERENCE_PHOTO: JSON.stringify(
      await Bun.file(join(dir, "assets", "reef2027.jpg"))
        .image()
        .resize(360)
        .webp({ quality: 90 })
        .dataurl(),
    ),
  },
  minify: true,
});
if (!result.success) throw Error(result.logs.join("\n"));
const js = await result.outputs[0].text();
let css = await Bun.file(join(dir, "style.css")).text();
css += await Bun.file(join(dir, "layouts.css")).text();
for (const [file, family, extra] of [
  ["archivo", "Archivo Variable", "font-stretch:62% 125%;"],
  ["recursive", "Recursive Variable", ""],
]) {
  const bytes = await Bun.file(
    join(dir, "assets", file + ".woff2"),
  ).arrayBuffer();
  const license = await Bun.file(
    join(
      dir,
      "assets",
      file === "archivo" ? "Archivo-LICENSE" : "Recursive-LICENSE",
    ),
  ).text();
  css =
    "/* " +
    license.replaceAll("*/", "") +
    ' */\n@font-face{font-family:"' +
    family +
    '";font-weight:100 1000;' +
    extra +
    "font-display:swap;src:url(data:font/woff2;base64," +
    Buffer.from(bytes).toString("base64") +
    ') format("woff2")}\n' +
    css;
}
const names = [
  ["studio", "Fold studio"],
  ["guide", "Fold guide"],
];
const init = `const preview=new URL(location.href).searchParams.get("preview");if(preview==="dark")document.documentElement.dataset.theme="dark";else if(window.parent!==window){try{const host=parent.document.documentElement;const sync=()=>{if(["dark","light"].includes(host.dataset.theme))document.documentElement.dataset.theme=host.dataset.theme;else delete document.documentElement.dataset.theme;};sync();new MutationObserver(sync).observe(host,{attributes:true,attributeFilter:["data-theme"]});}catch{}}`;
function page(title: string, mode: string, body: string, script: string) {
  const nav = names
    .map(
      ([id, n]) =>
        "<a " +
        (id === mode ? 'aria-current="page"' : "") +
        ' href="' +
        id +
        '.html">' +
        n +
        "</a>",
    )
    .join("");
  return (
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark"><script>' +
    init +
    "</script><style>" +
    css +
    "</style><title>" +
    title +
    ' · Snake Fold</title></head><body data-direction="' +
    mode +
    '"><header><a class="brand" style="text-decoration:none" href="index.html"><i aria-hidden="true"></i>Snake Fold</a><nav aria-label="Puzzle player">' +
    nav +
    "</nav></header><main>" +
    body +
    '</main><script type="module">' +
    script.replaceAll("</script", "<\\/script") +
    '</script><script>for(const a of document.querySelectorAll("header a")){const q=new URLSearchParams(location.search),href=new URL(a.href);for(const key of ["preset","figure","subject","wedges","q","tag","difficulty","page"]){for(const v of q.getAll(key))href.searchParams.append(key,v);}if(preview==="dark")href.searchParams.set("preview","dark");a.href=href;}</script></body></html>'
  );
}
for (const [id, title] of names)
  await Bun.write(join(dist, id + ".html"), page(title, id, "", js));
await Bun.write(
  join(dist, "lengths.html"),
  page("Single-view archive", "lengths", "", js),
);
await Bun.write(
  join(dist, "index.html"),
  page("Fold studio", "studio", "", js),
);
