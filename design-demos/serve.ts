import { join } from "node:path";

const dir = join(import.meta.dir, "build");
const pages = new Set([
  "index.html",
  "studio.html",
  "guide.html",
  "lengths.html",
]);
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: Number(Bun.env.SNAKE_FOLD_PORT ?? 4387),
  fetch(req) {
    const name = new URL(req.url).pathname.slice(1) || "index.html";
    if (name === "cobra-sam-v1.glb")
      return new Response(Bun.file(join(dir, name)), {
        headers: { "Content-Type": "model/gltf-binary" },
      });
    if (!pages.has(name))
      return new Response("Page not found", { status: 404 });
    return new Response(Bun.file(join(dir, name)), {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  },
});
console.log(server.url.href);
