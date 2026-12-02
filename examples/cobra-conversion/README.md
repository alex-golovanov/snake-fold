# The cobra reconstruction

The [generated studio image](cobra-studio-v1.png) led to one [SAM 3D Objects mesh](cobra-sam-v1.glb). The model inferred the hidden faces from that image. Its native GLB contains one vertex-colored mesh with 254,542 vertices and 509,080 triangles. The small gap where the tail ends beside the neck is easiest to see from above at a slight angle.

The single fal request used the studio PNG at 1312 × 1199, one box in pixel coordinates from (198, 22) to (1120, 1168), object ID 1, seed 42, no text prompt and vertex-color export. [Model documentation](https://fal.ai/models/fal-ai/sam-3/3d-objects/api)

## From mesh to moves

The [landmarks](landmarks.json) were placed by hand along the reconstructed coil, neck and hood in GLB coordinates. The search tries different allocations of wedges to those regions, lattice orientations, grid placements and wedge sizes. Each move belongs to the physical joint mechanism. The catalog cobra used to prepare the original image supplies no turns to this search.

The search marks the mesh surface on a 3D grid and flood-fills enclosed regions. Thin walls and openings on the underside leave voids in the scan. A second target fills gaps of up to 0.12 model units along scan lines within all three silhouettes. The model stands about one unit tall. This estimate treats the puzzle pieces as solid. It preserves the observed front, side and top projections. The search samples at 96 voxels across the longest dimension and the final measurements use 120.

Candidates receive half their ranking weight from 3D intersection over union on the filled target, a quarter from the weakest silhouette score, and a quarter from the mean silhouette score. All three projections share the same rigid registration and uniform scale. Folds outside the target count against the scores. Local refinement adjusts the registration and explores legal alternatives at both ends. The final replay checks the swept path of every joint rotation from a straight chain. The [fold data](folds.json) records ordered moves, the transform into GLB coordinates, the individual view scores, and the 3D scores against both forms of the target.

The search is bounded. The model does not simulate gravity, joint play, friction or the force needed to hold a pose.

## Replay locally

From the repository root, run the usual playground command and open the studio with `?figure=cobra`. Use the wedge-count links to compare lengths. **SAM mesh** shows the original unmodified reconstruction. **Overlay** keeps the fold and translucent scan in the same frame. The guide provides individual turns from the held end.

```sh
bun run dev
```

To repeat the local search from the saved GLB, run these commands from the repository root. They use the project dependencies and do not call the reconstruction provider.

```sh
mkdir -p .local/cobra-fit
for n in 12 24 36 48; do
  bun scripts/fit-cobra.ts "$n" ".local/cobra-fit/$n.json" || break
done
bun scripts/rank-cobra.ts .local/cobra-fit .local/cobra-fit/folds.json
```

The [conversion prompt and source credits](conversion-prompt-v1.md) describe how the studio image was made.
