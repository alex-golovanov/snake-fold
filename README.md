# Snake Fold

Snake Fold is a 3D folding guide for 24-, 36-, 48-, and 72-wedge Rubik’s Snakes. Pick a figure, turn it around to see how the pieces meet, then follow the folds on your own puzzle. Each step highlights the wedge to hold and tells you which way to twist the tail.

![Ryan A.’s finished Cobra in Snake Fold, with its raised hood, bent tail and Start folding control](docs/cobra-player.jpg)

## From a straight snake to a figure

Browse Thomas Wolter’s 260 original catalog entries, nine 36-piece CUBIDI shapes and selected longer patterns from Øistein Holen’s collection. Filter by piece count, name, creator, difficulty or subject. Drag a gallery preview to rotate it, or focus its tile and use the arrow keys. Select the tile to open the folds. [View the gallery](design-demos/screenshots/catalog-gallery.jpg)

1. Open a figure. Drag to rotate it, or focus the model and use the arrow keys. **Q** and **E** roll it so you can match the puzzle in your hands.
2. Select **Start folding** and straighten your snake. Count wedges from the end you hold. **Next fold** shows the joint, angle and direction, looking from the moving tail toward the held wedge.
3. Open **Fold sequence** to jump to a particular bend. Copy the address to share the figure at that step.

On an iPad, tap **Full screen** to keep the figure, current instruction and playback controls together. Rotate the iPad as you fold. **Exit full screen** returns to the same fold and viewing angle.

The simulator checks whether wedges clear each other throughout a turn. Some patterns use a checked alternative order to reach the published pose. The player flags turns it could not verify and identifies incomplete source instructions. [How to read the notation](examples/presets.md)

## Run locally

From the repository root, use Bun with the committed lockfile. The project pins Bun 1.4.5.

```sh
bun install --frozen-lockfile
bun run dev
```

Open [the local studio](http://127.0.0.1:4387/). The first build fetches a pinned copy of the pattern catalog and checks its SHA-256 digest. Later builds can use the verified local cache. Browsing and playback run entirely in the browser.

## Use it in a blog

`bun run build` writes the static site to `design-demos/build/`. Keep its files together when mounting it under a path of your choice. For example, a site serving those files under `/experiments/snake-fold/` can open a guide directly inside an article.

```html
<iframe
  title="Fold Ryan A.’s Cobra with a Rubik’s Snake"
  src="/experiments/snake-fold/studio.html?preset=cobra&amp;step=0"
  width="100%"
  height="760"
  allow="fullscreen"
  allowfullscreen
  loading="lazy"
></iframe>
```

The studio follows the reader’s color scheme. A same-origin parent can set `data-theme="light"` or `data-theme="dark"` on its root element, including while the guide is open.

### Geometry edition

Run `bun run build --geometry` to write the self-contained geometry edition to
`design-demos/build-geometry/`. It includes the 24-wedge Hollow ball recovered from the authored
[exact-cell target](examples/multiview/ball.json) and nine reconstructed
36-wedge CUBIDI shapes with step-by-step playback.
It excludes the Wolter and Holen catalogs and the archived photo and study data.
Keep the generated files together when mounting them under a subdirectory.

### Embed the geometry edition in a page

The geometry build also writes `embed/index.js` and `embed/style.css`. Load the
stylesheet inside a shadow root and pass a fresh element in that root to
`mount(container, { url, onSearch, onLinks })`. The host supplies Archivo Variable
and Recursive Variable, and can set `data-theme` on the container.

Pass a copy of the page URL. Use `onSearch(search)` to replace the current query
without adding a history entry for every turn. Render the `{ label, href }`
records from `onLinks` as links in the host toolbar. The guide uses `view=guide`.
Call the returned object's `destroy()` before removing the container or mounting
a different URL. The [entry point](design-demos/embed.ts) and
[options](design-demos/page.ts) describe the contract.

## Development

The studio uses TypeScript, Three.js and Bun. The mechanism and collision checks live in `src/`, the browser player in `design-demos/`, and the catalog compiler in `scripts/`. Separate experiments fit a chain to a solid model or three registered views. [3D fitting experiments](docs/multiview.md)

| Command             | Purpose                                             |
| ------------------- | --------------------------------------------------- |
| `bun run lint`      | Check lint rules, imports and formatting with Biome |
| `bun run format`    | Format project files                                |
| `bun run typecheck` | Type-check the app, solver, scripts and tests       |
| `bun run test`      | Run the regression suite                            |
| `bun run build`     | Build the static studio                             |

## Credits and reuse

Thomas Wolter and the contributing folders documented the patterns. David Oranchak archived the collection. Each figure links to its source, and the studio draws its own previews from the joint settings. The source repository fetches the catalog at build time. The resulting HTML embeds the collection, whose redistribution terms are unconfirmed. [Original fansite](https://thomas-wolter.de/index_en.html) · [Catalog archive](https://github.com/doranchak/rubiks-snake)

Archivo and Recursive are bundled under the SIL Open Font License. The research examples have separate image and model credits. [Archivo license](design-demos/assets/Archivo-LICENSE) · [Recursive license](design-demos/assets/Recursive-LICENSE) · [Cobra references](examples/cobra-conversion/conversion-prompt-v1.md) · [Seahorse photograph](design-demos/product-facts.md)
