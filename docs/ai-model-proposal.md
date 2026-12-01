# Propose a 3D target from reference images

Use this in an existing image-capable chat with the reference images attached. Save the OBJ block to a file and run the [mesh solver](multiview.md). A proposed model should be inspected from several angles before interpreting a successful fit.

```text
Use the attached views of the same subject to propose one closed, low-detail 3D model for a folding puzzle made of triangular prisms. Keep the proportions and spatial relationships of the features that identify the subject. Preserve significant holes and open gaps. Use a single coordinate frame and scale for the entire object. Use X across, Y upward and Z for depth. Give the object one unit of width along X and report its dimensions along all three axes.

First describe which dimensions and features you could see in the supplied images, and which you inferred. If a single photograph leaves the depth ambiguous, state the depth and symmetry assumptions you used. Then provide one complete Wavefront OBJ block with vertex positions and triangular faces. The mesh must enclose material, with each edge shared by exactly two faces. Match the shape with this one solid when viewed from the front, side, top and intermediate angles. Do not output puzzle joint rotations. The local solver will search for a physically foldable approximation at the chosen wedge width and count.
```
