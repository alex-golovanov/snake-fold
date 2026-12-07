import type { WolterCollection } from "../src/catalog";

// Editorial tags use the stable sequence number within each pinned collection.
// A pattern can occur in more than one group.
const groups: Record<WolterCollection, Record<string, number[]>> = {
  easy: {
    Animals: [15, 23, 50, 54, 59, 64, 75, 81, 83],
    Vehicles: [1, 2, 13, 21, 22, 52, 69],
    Nature: [4, 6, 26, 31, 37, 40, 49, 53, 66, 70],
    Architecture: [8, 14, 16, 20, 32, 35, 38, 39, 48, 71, 72, 76, 80],
    Objects: [7, 18, 19, 24, 25, 55, 56, 60, 63, 67, 68, 74, 78, 84],
    Symbols: [12, 41, 55, 57, 58, 62, 79],
    Geometry: [
      3, 5, 9, 10, 11, 12, 16, 27, 28, 29, 30, 36, 43, 44, 45, 46, 51, 55, 58,
      61, 62, 63, 65, 70,
    ],
  },
  hard: {
    Animals: [8, 12, 13, 17, 27, 36, 43, 46, 50, 51, 59, 60, 69],
    Vehicles: [11, 20, 26, 54, 68],
    Nature: [0, 2, 3, 15, 31, 38, 53, 57, 58, 61, 72],
    Architecture: [9, 23, 32, 34, 35, 44, 48, 55, 71],
    Objects: [1, 7, 10, 41, 45, 47, 62, 63, 64, 65, 66],
    Symbols: [4, 18, 49, 56],
    Geometry: [4, 6, 10, 18, 21, 22, 28, 33, 40, 49, 52, 55, 57, 67, 70],
  },
  manuals: {
    Animals: [
      0, 1, 3, 4, 7, 8, 10, 14, 15, 18, 19, 20, 21, 22, 23, 24, 27, 28, 30, 32,
    ],
    Vehicles: [17, 25, 31],
    Geometry: [5, 6, 11, 12],
    Objects: [9, 13, 16, 26, 29],
    Nature: [12],
    Characters: [2, 29],
  },
  fansfriends: {
    Animals: [0, 6, 7, 8, 13, 21, 22, 24, 26, 33, 42, 44, 48, 55, 59, 60],
    Vehicles: [1, 14, 20, 38, 57],
    Objects: [
      1, 2, 3, 5, 10, 12, 27, 29, 34, 35, 36, 43, 45, 46, 47, 49, 51, 56, 66,
      67, 68,
    ],
    Architecture: [34, 38, 57, 58, 62, 63],
    Geometry: [10, 23, 28, 31, 35, 37, 50, 52, 61, 64, 65, 67],
    Symbols: [11, 28, 40],
    Characters: [15, 32, 39, 41],
    Nature: [29, 30, 67],
  },
};
export function tagsFor(collection: WolterCollection, entry: string) {
  const number = Number(entry.split("-")[1]);
  const tags = Object.entries(groups[collection])
    .filter(([, ids]) => ids.includes(number))
    .map(([tag]) => tag);
  return tags.length ? tags : ["Abstract"];
}
