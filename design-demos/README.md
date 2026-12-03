# Fold studio

The home page opens on Gallery, with Ryan A.’s cobra in the first large tile. Drag a preview or focus its tile and use the arrow keys to rotate the finished shape. Open the tile to replay its folds. A link such as `studio.html?preset=heart` or `guide.html?preset=heart` selects the same pattern. The library includes 260 standard 24-wedge figures, a 12-wedge ring study and cobra reconstructions at 12, 24, 36 and 48 wedges. Search by shape or creator, choose a piece count or difficulty, and toggle any number of subject tags. A shape matches when it has any selected tag. The `pieces` and repeated `tag` parameters preserve those selections in shared links. Each playable catalog bend identifies the setting, numbered joint and physical turn. [Preset sources](../examples/presets.md)

The first build downloads the pinned catalog JSON and verifies its SHA-256 checksum. Later builds can use the project-local cache offline. Browsing and playback use the built files. Run `bun run dev` from the repository root, then open http://127.0.0.1:4387/. The loopback server runs until its process exits. Each draft embeds its fonts, styles, fold geometry and controls. The theme follows the system or a same-origin host’s explicit `data-theme`. Add `preview=dark` for a dark review from first paint.

The earlier reconstruction is at `studio.html?figure=cobra-scan`. Its optional overlay loads `cobra-sam-v1.glb` from the same directory. The earlier solid studies remain accessible, including `?figure=swan` and `?figure=ring`. [Folding against a 3D target](../docs/multiview.md)

The single-view archive preserves the earlier length comparison for a Gulf of Aqaba seahorse photograph. Add `?subject=swan` or `?subject=seahorse` to open a historical study in the studio. These experiments score a single projection.

Run the solver on decoded RGBA pixels with `bun scripts/solve-rgba.ts <width> <height> [lengths...] < pixels.rgba`. The output is JSON. To reproduce the seahorse results with FFmpeg as the image decoder, run this from the repository root.

```sh
ffmpeg -v error -i design-demos/assets/reef2027.jpg -f rawvideo -pix_fmt rgba pipe:1 | ./node_modules/.bin/bun scripts/solve-rgba.ts 1160 1692
```

## Catalog interface studies

Open `studio.html?layout=gallery` to browse the plates, `studio.html?layout=workbench` for the two-pane studio, or `studio.html?layout=manual&panel=figure&preset=cobra&step=13` to try a numbered instruction. Each study works with all catalog figures. [Design references and screenshots](polish-log.md)
