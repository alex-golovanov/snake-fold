# Snake Fold design studies

Open the index to compare the three interactive drafts. The alternate compositions are under the three sketches disclosure. The main links use System mode. Add `?preview=dark` for a dark review from first paint. The draft shell reads a same-origin host’s explicit `data-theme` when embedded.

Run `./node_modules/.bin/bun design-demos/build.ts` from the repository root, then `./node_modules/.bin/bun design-demos/serve.ts`. Open http://127.0.0.1:4387/. The loopback server runs until its process exits. Each draft embeds its fonts, styles, fold geometry and controls. The optional cobra comparison loads the original SAM mesh from the adjacent `cobra-sam-v1.glb` on the same origin. Use `?figure=cobra` in the studio to compare the four lengths.

Fold studio and Fold guide run the registered-view solver on opening. Choose Duck, Swan, Hollow ball or Diamond ring in the studio, then open the guide for the same figure. Each reference-view button rotates the current model. The player draws the engine’s triangular prisms with a CPU canvas renderer and highlights the held wedge. These are design prototypes. See [Folding against a 3D target](../docs/multiview.md) for running the solver on closed OBJ meshes or structured data.

The single-view archive preserves the earlier length comparison for a Gulf of Aqaba seahorse photograph. Add `?subject=swan` or `?subject=seahorse` to open a historical study in the studio. These experiments score a single projection.

Run the solver on decoded RGBA pixels with `bun scripts/solve-rgba.ts <width> <height> [lengths...] < pixels.rgba`. The output is JSON. To reproduce the seahorse results with FFmpeg as the image decoder, run this from the repository root.

```sh
ffmpeg -v error -i design-demos/assets/reef2027.jpg -f rawvideo -pix_fmt rgba pipe:1 | ./node_modules/.bin/bun scripts/solve-rgba.ts 1160 1692
```
