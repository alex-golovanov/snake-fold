# Cobra photograph to Rubik’s Snake

Attach the animal photograph first and the puzzle render second. This first experiment uses a standard 24-wedge snake. For a different animal, replace the paragraph about the cobra’s pose.

```text
Create a single studio product photograph of a physical Rubik’s Snake folded into the cobra in image 1. Take the pose from image 1 and the construction of the toy from image 2.

Build the entire figure from one continuous chain of 24 identical right-isosceles triangular prisms, alternating matte teal and ivory. Neighboring wedges meet on square faces and twist about the center of the shared face in quarter turns. Keep the wedges rigid and the joint seams visible. Let each end terminate in an ordinary puzzle wedge.

Give the cobra a low coil that carries its weight, a slender neck rising out of it, and a flared hood just below a small head that tips forward. Simplify the overlapping coils into one open angular turn on the floor. Form the hood by folding adjacent wedges back alongside each other. Its width should come from the chain itself. Leave a visible gap between the raised neck and the tail. Omit the basket and the animal’s surface markings.

Show one complete toy from a slightly elevated front three-quarter view. Show the broad face and one thin edge of the hood, the depth of the coil, and the point where the neck joins it. Use a seamless neutral-gray background, soft light, a faint contact shadow, sharp focus from head to tail, and clear space around the whole figure.
```

## Input images

1. [Indian cobra](indian-cobra.jpg), an unmodified photograph by Renaud d’Avout d’Auerstaedt, taken in New Delhi on August 24, 2005. [Original and credit](https://commons.wikimedia.org/wiki/File:Indian_cobra.jpg) · [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/)
2. [Puzzle construction reference](puzzle-cobra.png), rendered locally from the Snake Fold prism geometry. The pose follows Ryan A.’s published _Cobra_ fold, catalog entry `fansfriends-000-cobra-by-ryan-a`. Its 17 moves were replayed from straight through the collision checker. The render is a construction reference for the image model and can also serve as a known-fold input to a reconstruction experiment. [Fold catalog and notation](https://github.com/doranchak/rubiks-snake/blob/94754b46f89e51889026924c1a3a0c79f6dd7d00/data/figures.json) · [Standard puzzle](https://www.rubiks.com/products/rubiks-snake)

## Handoff to 3D

Inspect the generated image first. Trace the visible chain through the coil, neck and hood. A stretched wedge, a separate hood panel or a tail that merges into the neck would give the reconstruction model the wrong object. Hidden joints make an exact count ambiguous in one photograph.

Give the accepted single product image to SAM 3D Objects. Inspect the resulting mesh from the side and above for hood thickness, the open coil and clearance around the neck. Derive the target views from that one mesh in a common coordinate system. Foldability is established when the local solver replays a collision-checked sequence for the reconstructed target at the chosen tolerance.
