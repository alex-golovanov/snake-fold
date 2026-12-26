// Keep the live canvas and transport: a change of viewing mode must not
// interrupt a fold, reset its camera, or create a second playback loop.
export function enableFoldingScreen(
  main: HTMLElement,
  name: string,
  repaint: () => void,
  currentPage: () => URL,
  signal: AbortSignal,
) {
  const stage = main.querySelector<HTMLElement>(".stage");
  const dock = main.querySelector<HTMLElement>(
    ".ux-dock, .guide aside, .player",
  );
  if (!stage || !dock) return;

  const tools = document.createElement("div");
  tools.className = "fold-view-tools";
  stage.append(tools);
  function icon(button: HTMLButtonElement, label: string, path: string) {
    button.setAttribute("aria-label", label);
    button.title = label;
    button.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
  }
  const reset =
    main.querySelector<HTMLButtonElement>('[data-view="home"]') ??
    document.createElement("button");
  reset.type = "button";
  reset.className = "";
  reset.dataset.act = "home-view";
  icon(reset, "Reset view", "M3 10a9 9 0 1 1 2 8 M3 4v6h6");
  const enter = document.createElement("button");
  enter.type = "button";
  enter.setAttribute("aria-haspopup", "dialog");
  const expand = "M8 3H3v5 M16 3h5v5 M3 16v5h5 M21 16v5h-5";
  icon(enter, "Full screen", expand);
  for (const [action, label, path] of [
    ["zoom-out", "Zoom out", "M5 12h14"],
    ["zoom-in", "Zoom in", "M5 12h14 M12 5v14"],
  ] as const) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.act = action;
    icon(button, label, path);
    tools.append(button);
  }
  tools.append(reset, enter);
  let exitScreen: (() => void) | undefined;
  enter.addEventListener(
    "click",
    () => {
      if (exitScreen) return exitScreen();
      const scroll = { left: window.scrollX, top: window.scrollY };
      const dialog = document.createElement("dialog");
      dialog.className = "fold-dialog";
      dialog.setAttribute("aria-labelledby", "fold-screen-name");
      dialog.innerHTML = `<div class="fold-screen">
      <div class="fold-screen-bar"><strong id="fold-screen-name"></strong>
        <a hidden target="_blank" rel="noopener">Open full page</a>
      </div>
      <div class="fold-screen-controls"></div>
    </div>`;
      const panel = dialog.querySelector<HTMLElement>(".fold-screen");
      const title = dialog.querySelector("strong");
      const link = dialog.querySelector("a");
      const controls = dialog.querySelector(".fold-screen-controls");
      if (!panel || !title || !link || !controls) return;
      title.textContent = name;
      main.append(dialog);
      const restores: (() => void)[] = [];
      function move(
        node: Element,
        parent: Element,
        before: Element | null = null,
      ) {
        const place = document.createComment("fold player");
        node.replaceWith(place);
        parent.insertBefore(node, before);
        restores.push(() => place.replaceWith(node));
      }
      move(stage, panel, controls);
      move(dock, controls);
      const note = main.querySelector(".route-note");
      if (note) move(note, controls);

      icon(
        enter,
        "Exit full screen",
        "M3 8h5V3 M16 3v5h5 M8 21v-5H3 M21 16h-5v5",
      );
      dialog.showModal();
      enter.focus({ preventScroll: true });
      const resize = new ResizeObserver(repaint);
      resize.observe(stage);
      const listeners = new AbortController();
      function close() {
        exitScreen = undefined;
        signal.removeEventListener("abort", close);
        icon(enter, "Full screen", expand);
        listeners.abort();
        resize.disconnect();
        dialog.close();
        for (const restore of restores) restore();
        // Removing a native fullscreen element also exits fullscreen.
        dialog.remove();
        if (signal.aborted) return;
        enter.focus({ preventScroll: true });
        window.scrollTo({ ...scroll, behavior: "instant" });
        repaint();
      }
      exitScreen = close;
      signal.addEventListener("abort", close, { once: true });
      dialog.oncancel = (event) => {
        event.preventDefault();
        close();
      };
      const viewportFallback = () => {
        if (window.parent === window) return;
        link.hidden = false;
        link.href = currentPage().href;
      };
      if (document.fullscreenEnabled && panel.requestFullscreen) {
        panel.addEventListener(
          "fullscreenchange",
          () => {
            if (
              (panel.getRootNode() as Document | ShadowRoot)
                .fullscreenElement !== panel
            )
              close();
          },
          { signal: listeners.signal },
        );
        panel.requestFullscreen().catch(viewportFallback);
      } else viewportFallback();
    },
    { signal },
  );
}
