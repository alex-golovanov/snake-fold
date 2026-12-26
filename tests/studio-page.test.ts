import { expect, test } from "bun:test";
import { StudioPage } from "../design-demos/page";

function studio(search: string, direction = "studio") {
  const url = new URL(`https://example.org/puzzle${search}`);
  const changes: string[] = [];
  const dataset: DOMStringMap = { direction };
  const page = new StudioPage({ dataset } as HTMLElement, {
    url,
    onSearch: (value) => changes.push(value),
    onLinks: () => {},
  });
  return { page, changes, url };
}

test("studio and guide links keep the host route and repeated filters", () => {
  const { page } = studio("?pieces=36&tag=Animals&tag=Nature");
  const guide = page.href(`guide.html${page.url.search}`);
  expect(guide.pathname).toBe("/puzzle");
  expect(guide.searchParams.get("view")).toBe("guide");
  expect(page.href(`studio.html${guide.search}`).href).toBe(page.url.href);
});

test("sharing a guide step updates its host once and never changes another instance", () => {
  const { page, changes, url } = studio("?view=guide&step=7", "guide");
  const other = studio("?panel=figure");
  let links = "";
  page.refreshLinks = () => {
    links = page.href(`studio.html${page.url.search}`).search;
  };
  page.shareStep(7);
  page.shareStep(8);
  page.shareStep(8);
  expect(changes).toEqual(["?view=guide&step=8"]);
  expect(links).toBe("?step=8");
  expect(url.search).toBe("?view=guide&step=7");
  expect(other.page.url.search).toBe("?panel=figure");
});

test("step zero distinguishes a straight snake from the finished figure", () => {
  const figure = studio("?panel=figure");
  figure.page.shareStep(0);
  expect(figure.changes).toEqual(["?panel=figure&step=0"]);
  const guide = studio("?view=guide", "guide");
  guide.page.shareStep(0);
  expect(guide.changes).toEqual([]);
});
