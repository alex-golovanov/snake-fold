export type StudioLink = { label: string; href: string };
export type EmbedOptions = {
  url: URL;
  onSearch: (search: string) => void;
  onLinks: (links: StudioLink[]) => void;
};

/** One set of controls and one URL per studio, including in an embedded guide. */
export class StudioPage {
  readonly url: URL;
  refreshLinks?: () => void;
  readonly theme: HTMLElement;

  constructor(
    readonly body: HTMLElement,
    readonly host?: EmbedOptions,
  ) {
    this.url = new URL(host?.url.href ?? location.href);
    this.theme = host ? body : document.documentElement;
  }

  href(page: string) {
    const target = new URL(page, this.url);
    if (this.host) {
      target.pathname = this.url.pathname;
      target.searchParams.delete("view");
      if (page.startsWith("guide.html"))
        target.searchParams.set("view", "guide");
    }
    return target;
  }

  shareStep(step: number) {
    const current = this.url.searchParams.get("step");
    if (
      current === String(step) ||
      (current === null &&
        step === 0 &&
        this.body.dataset.direction === "guide")
    )
      return;
    const updated = new URL(this.url.href);
    updated.searchParams.set("step", String(step));
    this.replace(updated);
    if (this.host) return;
    for (const link of this.body.querySelectorAll<HTMLAnchorElement>(
      "header a",
    )) {
      const next = new URL(link.href);
      next.searchParams.set("step", String(step));
      link.href = next.href;
    }
  }

  replace(next: URL) {
    this.url.href = next.href;
    if (this.host) {
      this.host.onSearch(next.search);
      this.refreshLinks?.();
    } else history.replaceState(history.state, "", next);
  }
}
