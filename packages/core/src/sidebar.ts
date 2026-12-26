import type { PDFDocumentProxy } from "pdfjs-dist";
import { h, iconButton, setPressed } from "./dom";
import { getPageSizes, turnedSize, turnedViewport } from "./page-sizes";
import type { SanshoViewer } from "./viewer";

const THUMB_WIDTH = 150;

export class Sidebar {
  readonly el: HTMLElement;
  private viewer: SanshoViewer;
  private content: HTMLElement;
  private tabOutline: HTMLButtonElement;
  private tabThumbs: HTMLButtonElement;
  private mode: "outline" | "thumbs" = "outline";
  private doc: PDFDocumentProxy | null = null;
  private thumbs: HTMLElement[] = [];
  private observer: IntersectionObserver | null = null;
  private currentPage = 1;

  constructor(viewer: SanshoViewer) {
    this.viewer = viewer;
    const t = viewer.t;
    this.tabOutline = iconButton("outline", t("outline"), () => this.setMode("outline"));
    this.tabThumbs = iconButton("thumbs", t("thumbnails"), () => this.setMode("thumbs"));
    this.content = h("div", { class: "sp-sidebar-content" });
    this.el = h(
      "aside",
      { class: "sp-sidebar sp-hidden" },
      h("div", { class: "sp-sidebar-tabs" }, this.tabOutline, this.tabThumbs),
      this.content,
    );
    setPressed(this.tabOutline, true);
    setPressed(this.tabThumbs, false);
  }

  toggle(force?: boolean) {
    const show = force ?? this.el.classList.contains("sp-hidden");
    this.el.classList.toggle("sp-hidden", !show);
    const btn = this.viewer.root.querySelector<HTMLElement>(".sp-toolbar .sp-btn");
    if (btn) setPressed(btn, show);
    if (show) this.render();
  }

  get visible() {
    return !this.el.classList.contains("sp-hidden");
  }

  setDocument(doc: PDFDocumentProxy) {
    this.doc = doc;
    this.thumbs = [];
    this.currentPage = 1;
    if (this.visible) this.render();
    else this.content.replaceChildren();
  }

  setCurrentPage(n: number) {
    this.thumbs[this.currentPage - 1]?.classList.remove("sp-current");
    this.currentPage = n;
    const el = this.thumbs[n - 1];
    if (el) {
      el.classList.add("sp-current");
      if (this.mode === "thumbs" && this.visible) el.scrollIntoView({ block: "nearest" });
    }
  }

  /** Draw the thumbnails again (the pages were turned). */
  refreshThumbs() {
    if (this.visible && this.mode === "thumbs") this.render();
  }

  private setMode(mode: "outline" | "thumbs") {
    this.mode = mode;
    setPressed(this.tabOutline, mode === "outline");
    setPressed(this.tabThumbs, mode === "thumbs");
    this.render();
  }

  private render() {
    this.observer?.disconnect();
    this.observer = null;
    this.thumbs = [];
    this.content.replaceChildren();
    if (!this.doc) return;
    if (this.mode === "outline") void this.renderOutline(this.doc);
    else void this.renderThumbs(this.doc);
  }

  private async renderOutline(doc: PDFDocumentProxy) {
    const outline = await doc.getOutline();
    if (doc !== this.doc || this.mode !== "outline") return;
    if (!outline?.length) {
      this.content.append(h("div", { class: "sp-empty-note" }, this.viewer.t("noOutline")));
      return;
    }
    const build = (items: any[], depth: number): HTMLUListElement => {
      const ul = h("ul", { role: depth ? "group" : "tree" });
      for (const item of items) {
        const hasKids = item.items?.length > 0;
        const li = h("li", { role: "treeitem", class: hasKids && depth > 0 ? "sp-collapsed" : "" });
        const toggle = h(
          "button",
          {
            type: "button",
            class: "sp-outline-toggle",
            tabindex: -1,
            "aria-hidden": "true",
            style: hasKids ? "" : "visibility:hidden",
          },
          "",
        );
        const setArrow = () => (toggle.textContent = li.classList.contains("sp-collapsed") ? "▶" : "▼");
        setArrow();
        toggle.addEventListener("click", () => {
          li.classList.toggle("sp-collapsed");
          setArrow();
        });
        const link = h("a", { class: "sp-outline-link", tabindex: 0 }, item.title || "—");
        if (item.bold) link.style.fontWeight = "600";
        if (item.italic) link.style.fontStyle = "italic";
        link.addEventListener("click", () => {
          if (item.dest) void this.viewer.linkService.goToDestination(item.dest);
          else if (item.url) window.open(item.url, "_blank", "noopener");
        });
        li.append(h("div", { class: "sp-outline-item" }, toggle, link));
        if (hasKids) li.append(build(item.items, depth + 1));
        ul.append(li);
      }
      return ul;
    };
    this.content.append(h("nav", { class: "sp-outline" }, build(outline, 0)));
  }

  private async renderThumbs(doc: PDFDocumentProxy) {
    const turn = this.viewer.rotation;
    const sizes = await getPageSizes(doc);
    // Turned meanwhile: another call is drawing them.
    if (doc !== this.doc || this.mode !== "thumbs" || turn !== this.viewer.rotation) return;
    const wrap = h("div", { class: "sp-thumbs" });
    this.observer = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          if (!en.isIntersecting) continue;
          const el = en.target as HTMLElement;
          this.observer?.unobserve(el);
          void this.drawThumb(doc, Number(el.dataset.page), el.querySelector("canvas")!);
        }
      },
      { root: this.content, rootMargin: "300px 0px" },
    );
    sizes.forEach((size, i) => {
      const s = turnedSize(size, this.viewer.rotation);
      const w = THUMB_WIDTH;
      const hgt = Math.round((s.height / s.width) * w);
      const canvas = h("canvas", { class: "sp-thumb-canvas", style: `width:${w}px;height:${hgt}px` });
      const el = h(
        "div",
        { class: "sp-thumb", "data-page": i + 1, title: String(i + 1) },
        canvas,
        h("span", { class: "sp-thumb-label" }, String(i + 1)),
      );
      el.addEventListener("click", () => (this.viewer.pdfViewer.currentPageNumber = i + 1));
      this.thumbs.push(el);
      wrap.append(el);
      this.observer!.observe(el);
    });
    this.content.append(wrap);
    this.setCurrentPage(this.viewer.pdfViewer.currentPageNumber || 1);
  }

  private async drawThumb(doc: PDFDocumentProxy, pageNumber: number, canvas: HTMLCanvasElement) {
    const page = await doc.getPage(pageNumber);
    const turn = this.viewer.rotation;
    const base = turnedViewport(page, 1, turn);
    const ratio = window.devicePixelRatio || 1;
    const vp = turnedViewport(page, (THUMB_WIDTH / base.width) * ratio, turn);
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    await page.render({ canvas, viewport: vp } as any).promise.catch(() => {});
  }
}
