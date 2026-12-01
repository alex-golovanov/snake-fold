import { segmentImage } from "../src/mask";
import { LENGTHS } from "../src/mechanism";
import { search } from "../src/solver";

// Any image decoder can supply 8-bit RGBA pixels on stdin. The browser uses
// the same segmentation and search functions with canvas ImageData.
const [width, height, ...requested] = Bun.argv.slice(2).map(Number);
const lengths = requested.length ? requested : LENGTHS;
if (
  ![width, height].every((d) => Number.isSafeInteger(d) && d > 0) ||
  lengths.some((length) => !LENGTHS.some((n) => n === length))
) {
  throw Error(
    "Usage: bun scripts/solve-rgba.ts <width> <height> [12 24 36 48] < pixels.rgba",
  );
}
const rgba = new Uint8ClampedArray(await Bun.stdin.arrayBuffer());
if (rgba.length !== width * height * 4)
  throw Error("RGBA byte count does not match the dimensions.");
const mask = segmentImage(rgba, width, height);
const figures = lengths.map((length) => search(mask, length));
console.log(JSON.stringify({ mask: [...mask], figures }));
