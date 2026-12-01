# Snake Fold design studies

Open the index to compare the three interactive drafts. The alternate compositions are under the three sketches disclosure. The main links use System mode. Add `?preview=dark` for a dark review from first paint. The draft shell reads a same-origin host’s explicit `data-theme` when embedded.

Run `./node_modules/.bin/bun design-demos/build.ts` from the repository root, then `./node_modules/.bin/bun design-demos/serve.ts`. Open http://127.0.0.1:4387/. The loopback server runs until its process exits. Each full draft embeds its fonts, styles, geometry and controls and can also be viewed separately offline.

The three drafts use the same validated fold data. The CPU canvas projects the engine’s triangular prisms and highlights the held wedge. These are design prototypes. Production shadcn/ui components, Three.js rendering in the player, and mounting the selected player on a Vike page are the implementation work after direction selection.

The default subject uses the bundled Gulf of Aqaba seahorse photograph. Add `?subject=swan` to a player URL to compare the original drawn reference. A saved result includes the normalized mask, moves and matched camera direction for each length.

Run the solver on decoded RGBA pixels with `bun scripts/solve-rgba.ts <width> <height> [lengths...] < pixels.rgba`. The output is JSON. To reproduce the seahorse results with FFmpeg as the image decoder, run this from the repository root.

```sh
ffmpeg -v error -i design-demos/assets/reef2027.jpg -f rawvideo -pix_fmt rgba pipe:1 | ./node_modules/.bin/bun scripts/solve-rgba.ts 1160 1692
```
