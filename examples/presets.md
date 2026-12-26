# The fold catalog

The studio reads all 260 standard 24-wedge entries from David Oranchak’s archive of Thomas Wolter’s collection. Each figure links to its entry in the pinned source. The build downloads that JSON as data, verifies the content hash and caches it under `.local/catalog/`. It generates the playable catalog locally. The browser renders the thumbnails from the same wedge geometry as the player. [Source catalog](https://github.com/doranchak/rubiks-snake/blob/94754b46f89e51889026924c1a3a0c79f6dd7d00/data/figures.json) · [Original credits](https://github.com/doranchak/rubiks-snake#credits)

The first ten shapes include Ryan A.’s Cobra and Lee F.’s Heart. The original book and fan collections do not specify difficulty. The filters preserve the 85 Easy and 73 Hard entries, mark the other 102 Unrated, and add our editorial subject tags. Catalog position distinguishes similarly named patterns. The archive has no listed license for redistribution of its collection or photography. A public release of the complete bundled database still needs its reuse terms confirmed.

## CUBIDI’s 36-piece shapes

Choose **36** under **Pieces** to see all nine shapes from the [CUBIDI Magic Snake guide](https://m.media-amazon.com/images/I/D1inDv2M1gS.pdf). The [presets](cubidi-presets.json) encode the reconstructed poses and Snake Fold’s own moves. Each pose has 35 joint settings. A change of viewing angle in the guide does not count as a fold.

The build checks that every fold ends without overlapping wedges and that playback reaches the saved pose. The simulator also checks the motion between positions. For Sword, Cat, Camel, Giraffe and Airplane, the player lists the folds where the wedges may catch.

## Holen’s longer patterns

The [Holen presets](holen-presets.json) retain the published name, starting wedge, and final joint settings from the original applet. Holen’s first zero marks the starting wedge. The remaining digits give the final setting of each joint. Snake Fold counts rotations in the opposite direction and uses its own checked move order to reach those settings. The build replays every saved move from straight and compares the resulting pose to the published one. The gallery includes the figures for which this check passes. [Original applet data](https://www.oisteinholen.no/rubik/snake_small.cdf) · [Published gallery](https://www.oisteinholen.no/rubik/snake_patterns_for_extra_long_Rubiks_snakes.html)

## Reading a move

The player identifies each joint by its neighboring base wedge. The base wedges are physical wedges 1, 3, 5 and so on. In `2L3`, base wedge 2 is physical wedge 3, L selects the joint before it, and 3 is the joint’s absolute setting. The player labels that hinge **joint 2**, highlights the held wedge and marks the axis on the model. Directions are given looking from the moving tail toward the held wedge.

For Wolter’s figures, the source notation remains visible. The player uses the published order where the simulator can certify clearance. For other entries it tries a route to the same final settings and verifies each swept motion. A few checked routes temporarily move a joint to make room. When clearance is unverified, the studio labels the published route. It flags the intersecting pose separately. Snowflake and Ryan A.’s Rattlesnake each end in an incomplete `12R` token. Spiral staircase also contains `1L3`, an address before the first physical joint. The guides identify and skip the affected instructions.

## Further references

- Øistein Holen’s gallery also contains 48- and 72-wedge patterns with a joint-by-joint digit notation. [Pattern gallery](https://www.oisteinholen.no/rubik/snake.html)
- Winning Moves’ original solution booklet illustrates basic and advanced figures and explains the physical turns. [Solution booklet](https://www.winning-moves.com/images/Rubiks_snake.pdf)
