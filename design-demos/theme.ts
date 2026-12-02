// Inlined before the stylesheet, so an embedded guide inherits the blog's theme on first paint.
const root = document.documentElement;
if (new URLSearchParams(location.search).get("preview") === "dark") {
  root.dataset.theme = "dark";
} else if (window.parent !== window) {
  try {
    const host = window.parent.document.documentElement;
    const sync = () => {
      const theme = host.dataset.theme;
      if (theme === "light" || theme === "dark") root.dataset.theme = theme;
      else delete root.dataset.theme;
    };
    sync();
    new MutationObserver(sync).observe(host, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
  } catch {
    // A cross-origin frame follows the browser's color scheme.
  }
}
