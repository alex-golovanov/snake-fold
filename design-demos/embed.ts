import { type EmbedOptions, StudioPage } from "./page";
import { startPlayer } from "./player";

export function mount(container: HTMLElement, options: EmbedOptions) {
  const page = new StudioPage(container, options);
  container.classList.add("snake-fold");
  container.dataset.direction =
    page.url.searchParams.get("view") === "guide" ? "guide" : "studio";
  const main = document.createElement("main");
  main.setAttribute("role", "presentation");
  container.replaceChildren(main);
  return startPlayer(page);
}
