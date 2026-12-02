// Keep the live canvas and transport: a change of viewing mode must not
// interrupt a fold, reset its camera, or create a second playback loop.
export function enableFoldingScreen(
  main: HTMLElement,
  name: string,
  repaint: () => void,
  currentPage: () => URL,
) {
  const stage = main.querySelector<HTMLElement>(".stage");
  const dock = main.querySelector<HTMLElement>(
    ".ux-dock, .guide aside, .player",
  );
  if (!stage || !dock) return;

  const enter = document.createElement("button");
  enter.type = "button";
  enter.className = "fold-expand";
  enter.textContent = "Full screen";
  enter.setAttribute("aria-haspopup", "dialog");
  const tools = main.querySelector(".ux-model-tools");
  if (tools) tools.append(enter);
  else dock.append(enter);

  enter.addEventListener("click", () => {
    const scroll = { left: window.scrollX, top: window.scrollY };
    const dialog = document.createElement("dialog");
    dialog.className = "fold-dialog";
    dialog.setAttribute("aria-labelledby", "fold-screen-name");
    dialog.innerHTML = `<div class="fold-screen">
      <div class="fold-screen-bar"><strong id="fold-screen-name"></strong>
        <a hidden target="_blank" rel="noopener">Open full page</a>
        <button type="button" class="fold-expand" autofocus>Exit full screen</button>
      </div>
      <div class="fold-screen-controls"></div>
    </div>`;
    const panel = dialog.querySelector<HTMLElement>(".fold-screen");
    const title = dialog.querySelector("strong");
    const exit = dialog.querySelector("button");
    const link = dialog.querySelector("a");
    const controls = dialog.querySelector(".fold-screen-controls");
    if (!panel || !title || !exit || !link || !controls) return;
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
    const reset = tools?.querySelector('[data-act="home-view"]');
    if (reset && exit.parentElement) move(reset, exit.parentElement, exit);
    const note = main.querySelector(".route-note");
    if (note) move(note, controls);

    dialog.showModal();
    const resize = new ResizeObserver(repaint);
    resize.observe(stage);
    const listeners = new AbortController();
    function close() {
      listeners.abort();
      resize.disconnect();
      dialog.close();
      for (const restore of restores) restore();
      // Removing a native fullscreen element also exits fullscreen.
      dialog.remove();
      enter.focus({ preventScroll: true });
      window.scrollTo({ ...scroll, behavior: "instant" });
      repaint();
    }
    exit.onclick = close;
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
          if (document.fullscreenElement !== panel) close();
        },
        { signal: listeners.signal },
      );
      panel.requestFullscreen().catch(viewportFallback);
    } else viewportFallback();
  });
}
