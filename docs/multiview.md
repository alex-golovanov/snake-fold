# Folding against a 3D target

The search places a connected chain of triangular prisms in one coordinate system. Each joint has four legal settings. Placing a wedge updates the front, side and top projections together. The search rejects intersecting wedges and keeps a separate overlap requirement for each view. A closed mesh adds a fourth requirement for the material actually inside the object. A target specified in exact wedge cells can constrain every occupied cell and cut directly.

A result includes a rigid registration and a sequence from the straight snake. Before returning it, the solver checks the swept arc of each move, reconstructs the final occupied cells from those moves, and compares them with the target again. The search returns the first sequence that clears the requested thresholds. It does not establish a globally optimal fit or shortest sequence.

## Try a target

Run these commands from the project root using the installed Bun runtime.

```sh
./node_modules/.bin/bun scripts/solve-views.ts examples/multiview/swan.json 24
./node_modules/.bin/bun scripts/solve-views.ts examples/multiview/ball.json 24
./node_modules/.bin/bun scripts/solve-mesh.ts examples/multiview/washer.obj 12
```

The views command accepts an optional placement budget followed by the minimum overlap. The mesh command takes the physical wedge width in OBJ units, minimum overlap and placement budget, in that order. Defaults are one mesh unit, exact overlap and 200,000 placements. Supported lengths are 12, 24, 36 and 48. Overlap is intersection divided by union. For a mesh, the same threshold applies to each of the three views and the sampled interior.

## What the examples establish

| Target                            | Supplied to the search                                                                                                                                                 | Independent check                                                                                                                                         |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Swan and duck                     | Three orthographic projections of each documented 24-wedge figure                                                                                                      | The replayed sequence recovers every occupied cell and wedge cut in a withheld 3D reference. The reference fold sequence is never supplied to the search. |
| Raised-bill and long-necked swans | Modified 24-wedge target solids. The raised bill transfers a single wedge from below the body. The second version also reshapes the neck.                              | Both replay to the specified occupied cells. The documented swan is retained as an independent control.                                                   |
| Hollow ball                       | A target in a 3 × 3 × 3 grid. The six face-center cells are full, each of the twelve edge cells contains one inward-facing half, and the center and corners are empty. | Filling the center leaves all three projections unchanged. The 24-wedge solution reproduces the specified empty center and every cut.                     |
| Diamond ring                      | A closed square-washer mesh with outer and inner circumradii of 2 and 1, and depth 1                                                                                   | Twelve wedges form the ring in three half-turns. Its three projections and sampled material occupancy all match.                                          |

The duck and swan controls use Thomas Wolter’s documented fold configurations. The washer and hollow ball are defined geometrically. [Folding manuals](https://thomas-wolter.de/rubik_manuals_en.html) · [Wolter notation](https://thomas-wolter.de/rubik_notation_en.html)

A reusable [3D model proposal prompt](ai-model-proposal.md) can be used in an existing chat to produce an OBJ hypothesis from photographs.

## A photograph with unknown depth

`examples/multiview/seahorse-estimate.obj` is a hand-built hypothesis. Its side profile follows a photograph. Its elliptical cross-sections supply an estimated depth along the snout, body and curled tail. That depth was never observed. The OBJ is scaled to roughly twelve cubic wedge units. [Source photograph and attribution](https://commons.wikimedia.org/wiki/File:Hippocampus.jpg)

```sh
./node_modules/.bin/bun scripts/solve-mesh.ts examples/multiview/seahorse-estimate.obj 24 1 0.9 2000000
./node_modules/.bin/bun scripts/solve-mesh.ts examples/multiview/seahorse-estimate.obj 48 0.793700526 0.9 2000000
```

At those scales and that registration, the 24-wedge search exhausted its target box. The 48-wedge search reached its two-million-placement budget. Neither produced a fold meeting 90% in all three views and sampled volume. Different scales, grid alignments, or a different anatomical model define different experiments. Paired calibrated views or a scan would provide independent evidence for the depth.

## Target format and search bounds

- All views use one origin and wedge width. For `dimensions = [w,h,d]`, front is X across and Y up, side is Z across and Y up, and top is X across and Z up. Rows run from the highest vertical coordinate downward. The solver searches all grid-aligned starting wedge orientations inside this box.
- Each character is a hexadecimal mask for one projected unit square, split into four triangles meeting at its center. Bottom is bit 1, right is 2, top is 4 and left is 8. For example, `f` fills the square and `3` fills its bottom-right half. All three views are required.
- Optional `solid` entries are `[x,y,z,cut]`. A single wedge uses `cut = 9*nx + 3*ny + nz` for the outward normal of its diagonal face. Two components of that normal are ±1 and the other is zero. Code 127 denotes a full cell. Omitted cells are empty.
- Closed OBJ meshes are registered once and projected orthographically. The rasterizer samples nine points in each projected triangle sector. For the interior, crossing parity on parallel scan lines supplies a 48-bit occupancy mask per cell. Every legal wedge covers exactly 24 probes. This is a finite-resolution volume comparison for curved geometry. Thin details may be lost.
- An approximate search explores several starting tips, then uses depth-first search within the remaining budget. A branch is discarded as soon as its remaining wedges could no longer meet any one requirement. A `solved` result includes the independently replayed scores. `exhausted` means there is no qualifying placement within the given finite registration. `budget` means a search, memory, or routing limit was reached. `unrouted` means a matching arrangement was found but the route planner could not certify a folding sequence.
