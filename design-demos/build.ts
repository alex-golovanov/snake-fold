import { copyFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { maskSvg, thumb } from "./thumb";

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
  ["lengths", "Single-view archive"],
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
    '"><header><a class="brand" style="text-decoration:none" href="index.html"><i aria-hidden="true"></i>Snake Fold</a><nav aria-label="Design directions">' +
    nav +
    "</nav></header><main>" +
    body +
    '</main><script type="module">' +
    script.replaceAll("</script", "<\\/script") +
    '</script><script>for(const a of document.querySelectorAll("header a[href$=\'.html\']")){const params=new URLSearchParams(location.search);const href=new URL(a.href);if(["swan","seahorse"].includes(params.get("subject")))href.searchParams.set("subject",params.get("subject"));if(["duck","swan","swan-long","ring","ball","cobra"].includes(params.get("figure")))href.searchParams.set("figure",params.get("figure"));if(href.searchParams.get("figure")==="cobra"&&params.has("wedges"))href.searchParams.set("wedges",params.get("wedges"));if(preview==="dark")href.searchParams.set("preview","dark");a.href=href;}if(preview==="dark")document.querySelectorAll("main a[href$=\'.html\']").forEach(a=>a.search="?preview=dark")</script></body></html>'
  );
}
for (const [id, title] of names)
  await Bun.write(join(dist, id + ".html"), page(title, id, "", js));
let board = await Bun.file(join(dir, "board.html")).text();
board = board
  .replaceAll("{{shape}}", thumb(1))
  .replaceAll("{{start}}", thumb(0))
  .replaceAll("{{mid}}", thumb(0.6))
  .replaceAll("{{mask}}", maskSvg);
for (const [id] of names) {
  const shot = Bun.file(join(dir, "screenshots", id + ".jpg"));
  const img = (await shot.exists())
    ? "data:image/jpeg;base64," +
      Buffer.from(await shot.arrayBuffer()).toString("base64")
    : "data:image/svg+xml;base64," + Buffer.from(thumb(1)).toString("base64");
  board = board.replace("{{" + id + "}}", img);
}
await Bun.write(
  join(dist, "index.html"),
  page("Design directions", "index", board, ""),
);
