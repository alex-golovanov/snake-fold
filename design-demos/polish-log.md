# Catalog design review

The physical task starts with recognizing a figure and ends with knowing which joint to turn next. Each study uses the same catalog, model orientation and folding sequence. The image plates are rendered from the actual wedge geometry. [Studio before the redesign](screenshots/catalog-before.jpg)

| Study                                            | First decision                                                                                                                                                                       | Reference                                                                                                                                                                     |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Gallery](screenshots/catalog-gallery.jpg)       | Pick a figure by its shape. Search, difficulty and category sit above the results. Opening a tile takes you to its player.                                                           | [Air’s visual library and filters](https://mobbin.com/screens/e9ca73a1-8a6c-4954-bec2-2a97f07dad7d?utm_source=chatgpt&utm_medium=ai-assistant&utm_source_platform=mcp)        |
| [Workbench](screenshots/catalog-workbench.jpg)   | Inspect the finished figure while scanning other shapes in a rail. A phone gets a dedicated library view.                                                                            | [Firecrawl’s Alloy workspace](https://www.firecrawl.dev/blog/alloy-design-harness)                                                                                            |
| [Folding manual](screenshots/catalog-manual.jpg) | Read the physical instruction beside the model, with the numbered sequence underneath. The linked example opens on fold 13 so the highlighted joint and instruction can be compared. | [Skillshare’s lesson player and sequence](https://mobbin.com/screens/bada8b01-584a-44a5-b048-17c60442bc17?utm_source=chatgpt&utm_medium=ai-assistant&utm_source_platform=mcp) |

The other sketches explored a category index, an always-open thumbnail drawer and one thumbnail per move. The index hides the figures' silhouettes, the open drawer consumes the model area on a phone, and showing every intermediate pose makes early folds hard to distinguish.

## Alignment and interaction

Alex selected Gallery as the starting view. A full page has three five-figure blocks. A large tile leads on the left, moves to the right in the middle block, then returns to the left. Each block contains four small tiles. Cobra and Turtle are the first two features. Phones use two columns and keep the alternating sides. The current gallery uses a difficulty switch and multi-select tags. The Workbench and Folding Manual images above show the earlier review drafts.

The previous filters used browser-drawn arrows beside padded select text. The shared select now reserves its own trailing space, draws one centered chevron and keeps a native picker and keyboard interaction. The narrow workbench initially cut off the category label, so its label and control now share a row with room for the category name. A mobile screenshot also showed the brand touching the top edge while the navigation sat lower. Both align to the center of the header.

The first gallery draft put the featured figure's name below the fold on a short laptop screen. Its name now appears above the large rendering. Search results and later pages use equal tiles. The source credit in the first workbench appeared twice, so the secondary link now names its destination.

The catalog and guide retain the filter and current fold in the address. Going back to the library lets the reader resume that fold. On selecting another shape, its player opens on the finished figure. Pagination moves keyboard focus to the first result.

References reviewed December 2, 2026. Mobbin supplied the two product screens above. Firecrawl’s keyless scrape rejected this network. The Alloy reference came from its published article and the existing local reference capture.
