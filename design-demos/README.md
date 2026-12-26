# Fold studio

The home page opens on Gallery, with Ryan A.’s cobra in the first large tile. Drag a preview or focus its tile and use the arrow keys to rotate the finished shape. Open the tile to replay its folds. A link such as `studio.html?preset=heart` or `guide.html?preset=heart` selects the same pattern. Choose 24 pieces for Wolter’s catalog, 36 for the nine CUBIDI shapes, or 48 or 72 pieces for Holen’s figures with checked fold sequences. Search by shape or creator, choose a difficulty, and toggle any number of subject tags. A shape matches when it has any selected tag. The `pieces` and repeated `tag` parameters preserve those selections in shared links. Each playable catalog bend identifies the setting, numbered joint and physical turn. [Preset sources](../examples/presets.md)

The first build downloads the pinned catalog JSON and verifies its SHA-256 checksum. Later builds can use the project-local cache offline. Browsing and playback use the built files. Run `bun run dev` from the repository root, then open http://127.0.0.1:4387/. The loopback server runs until its process exits. Each draft embeds its fonts, styles, fold geometry and controls. The theme follows the system or a same-origin host’s explicit `data-theme`. Add `preview=dark` for a dark review from first paint.

The Swan study is available at `studio.html?figure=swan`. [Folding against a 3D target](../docs/multiview.md)

The single-view archive preserves the earlier length comparison for a Gulf of Aqaba seahorse photograph. Add `?subject=swan` or `?subject=seahorse` to open a historical study in the studio. These experiments score a single projection.

Run the solver on decoded RGBA pixels with `bun scripts/solve-rgba.ts <width> <height> [lengths...] < pixels.rgba`. The output is JSON. To reproduce the seahorse results with FFmpeg as the image decoder, run this from the repository root.

```sh
ffmpeg -v error -i design-demos/assets/reef2027.jpg -f rawvideo -pix_fmt rgba pipe:1 | ./node_modules/.bin/bun scripts/solve-rgba.ts 1160 1692
```

## Catalog interface studies

Open `studio.html?layout=gallery` to browse the plates, `studio.html?layout=workbench` for the two-pane studio, or `studio.html?layout=manual&panel=figure&preset=cobra&step=13` to try a numbered instruction. Each study works with all catalog figures. [Design references and screenshots](polish-log.md)
