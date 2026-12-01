# Snake Fold design studies

Open the index to compare the three interactive drafts. The alternate compositions are under the three sketches disclosure. The main links use System mode. Add `?preview=dark` for a dark review from first paint. The draft shell reads a same-origin host’s explicit `data-theme` when embedded.

Run `./node_modules/.bin/bun design-demos/build.ts` from the repository root, then `./node_modules/.bin/bun design-demos/serve.ts`. Open http://127.0.0.1:4387/. The loopback server runs until its process exits. Each full draft embeds its fonts, styles, geometry and controls and can also be viewed separately offline.

The three drafts use the same validated fold data. The CPU canvas projects the engine’s triangular prisms and highlights the held wedge. These are design prototypes. Production shadcn/ui components, Three.js rendering in the player, and mounting the selected player on a Vike page are the implementation work after direction selection.
