import { expect, test } from "bun:test";
import {
  libraryHref,
  makePreset,
  presetHref,
  selectedPreset,
} from "../design-demos/presets";
import { compileCatalog } from "../scripts/build-catalog";
import { tagsFor } from "../scripts/catalog-tags";
import { matchesCatalog, readNotation, stepCodes } from "../src/catalog";
import { validateMoves } from "../src/collision";

const entry = (id: string, title: string, notation: string) => ({
  id,
  title,
  notation,
  rotation: "[0,0,0]",
});
const fixture = JSON.stringify(
  {
    figures: {
      easy: [
        entry(
          "easy-001-speedboat",
          "Speedboat",
          "2R1-4L1-6R1-5L3-4R2-7L2-7R3-9L1-9R2-10L3-11R3",
        ),
      ],
      hard: [entry("hard-008-chick", "Chick", "1R1")],
      manuals: [],
      fansfriends: [
        entry(
          "fansfriends-000-cobra-by-ryan-a",
          "Cobra - by Ryan A.",
          "2L3-2R3-3L1-3R1-4L1-5L3-4R1-5R3-6L3-7L1-6R3-7R3-8L1-9L1-9R1-11L2-12R1",
        ),
      ],
    },
  },
  null,
  2,
);
const records = compileCatalog(fixture),
  items = records.map(makePreset);
test("published joint settings, checked playback and displayed codes agree", () => {
  for (const p of items) {
    const checked = validateMoves(24, p.figure.moves)
      .map((t) => ((t % 4) + 4) % 4)
      .join("");
    expect(checked).toBe(p.pose);
    expect(readNotation(p.notation).turns.join("")).toBe(checked);
    expect(readNotation(p.codes.join("-")).turns.join("")).toBe(checked);
  }
  expect(items[0].pose).toBe("01331311313333031002001");
});
test("notation revisits use absolute settings and incomplete tokens stay visible", () => {
  const parsed = readNotation("2L1-2L3-1R1-1R0-12R");
  expect(parsed.omitted).toEqual(["12R"]);
  expect(stepCodes(parsed.moves)).toEqual(["2L1", "2L3", "1R1", "1R0"]);
});
test("category, difficulty, and creator filters combine", () => {
  expect(
    items
      .filter((p) => matchesCatalog(p, "Ryan", "Unrated", "Animals"))
      .map((p) => p.id),
  ).toEqual(["cobra"]);
  expect(
    items
      .filter((p) => matchesCatalog(p, "", "Easy", "Vehicles"))
      .map((p) => p.id),
  ).toEqual(["speedboat"]);
  expect(
    items
      .filter((p) => matchesCatalog(p, "", "Hard", "Animals"))
      .map((p) => p.name),
  ).toEqual(["Chick"]);
  expect(
    items.filter((p) => matchesCatalog(p, "cobra", "Hard", "Animals")),
  ).toEqual([]);
});
test("shareable selections retain filters and earlier reconstruction links", () => {
  expect(selectedPreset(new URLSearchParams(), items)?.id).toBe("cobra");
  expect(
    selectedPreset(new URLSearchParams("figure=cobra&wedges=48"), items),
  ).toBeUndefined();
  expect(
    selectedPreset(new URLSearchParams("figure=cobra-scan"), items),
  ).toBeUndefined();
  for (const p of items) {
    const q = new URL(
      presetHref(
        "guide.html",
        p.id,
        "?preview=dark&pieces=24&tag=Animals&tag=Vehicles",
      ),
      "http://localhost",
    ).searchParams;
    expect(q.getAll("tag")).toEqual(["Animals", "Vehicles"]);
    expect(q.get("pieces")).toBe("24");
    expect(selectedPreset(q, items)).toBe(p);
  }
});

test("a shape matches any selected tag alongside its difficulty and search terms", () => {
  const shape = {
    name: "Snowflake",
    collection: "manuals" as const,
    tags: tagsFor("manuals", "manuals-012-snowflake"),
  };
  expect(shape.tags).toEqual(["Geometry", "Nature"]);
  for (const tag of shape.tags) {
    expect(matchesCatalog(shape, "snow", "Unrated", ["Vehicles", tag])).toBe(
      true,
    );
  }
  expect(matchesCatalog(shape, "", "", [])).toBe(true);
  expect(matchesCatalog(shape, "", "", ["Symbols", "Vehicles"])).toBe(false);
  expect(matchesCatalog(shape, "", "Hard", shape.tags)).toBe(false);
});

test("study navigation distinguishes the study length from the library filter", () => {
  const study = new URLSearchParams(
    "study=cobra&wedges=48&pieces=36&tag=Animals&step=2",
  );
  expect(selectedPreset(study, items)).toBeUndefined();
  const link = new URL(
    presetHref("studio.html", "cobra", study.toString()),
    "http://localhost",
  );
  expect(link.searchParams.has("study")).toBe(false);
  expect(link.searchParams.has("wedges")).toBe(false);
  expect(link.searchParams.get("tag")).toBe("Animals");
  expect(link.searchParams.get("pieces")).toBe("36");
  expect(selectedPreset(link.searchParams, items)?.id).toBe("cobra");
  expect(libraryHref(study.toString())).toBe(
    "studio.html?pieces=36&tag=Animals&panel=library",
  );
});
