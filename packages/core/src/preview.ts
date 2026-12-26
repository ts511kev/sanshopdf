// Link target preview windows.
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import { enableAutoscroll } from "./autoscroll";
import { h, iconButton, clamp } from "./dom";
import { getPageSizes, turnedSize, turnedViewport, type PageSize } from "./page-sizes";
import type { SanshoViewer } from "./viewer";
import type { DestLabel, ViewLocation } from "./types";
import type { PreviewPrefs } from "./preview-memory";

const CSS_UNITS = 96 / 72;
const HOVER_DELAY = 250;
/** Time a window stays after the mouse has left it and its link. */
const HIDE_DELAY = 250;
/** Space between a link and its window; the resize handles reach this far out (styles.css). */
const LINK_GAP = 8;
/** A page must stay visible this long before it is rendered (fast scrolling renders nothing). */
const RENDER_DWELL = 80;
const INITIAL_RANGE = 3;
const MAX_RENDERED = 24;
const ZOOM_STEP = 1.2;

interface Target {
  pageIndex: number;
  left: number | null;
  top: number | null;
  /** Named destination, e.g. "cite.knuth" or "equation.2.1", if the link used one. */
  name?: string;
}

/** Colour group of a target tag (see .sp-pv-tag in styles.css). */
export function tagKind(tag: string): string {
  const t = tag.toLowerCase().replace(/\*$/, "");
  if (/^(cite|bib)/.test(t)) return "cite";
  if (/^(equation|eq|align|gather|multline|amsmath)/.test(t)) return "equation";
  if (/^(part|chapter|section|subsection|subsubsection|paragraph|subparagraph|appendix|toc)/.test(t)) return "section";
  if (/^(figure|table|subfigure|subtable|lstlisting|listing|algorithm)/.test(t)) return "float";
  if (/^(theorem|lemma|corollary|proposition|definition|remark|example|proof|thm|lem|cor|prop|defn?)/.test(t)) return "theorem";
  if (/^(item|enumi|footnote|hfootnote|note)/.test(t)) return "note";
  if (t === "page") return "page";
  return "other";
}

/**
 * The kind of a named destination, from the name LaTeX (hyperref) gives it:
 * "cite.knuth" -> "cite", "equation.2.1" -> "equation", "section*.3" -> "section*".
 */
export function destTag(name: string | undefined): string | null {
  const m = name ? /^([A-Za-z][A-Za-z*]*)\./.exec(name) : null;
  return m ? m[1] : null;
}

/**
 * The name written in the .tex file for a destination: the citation key, which hyperref
 * keeps in the name ("cite.knuth", biblatex "cite.0@knuth"), or the \label the host found
 * for it (see SanshoViewer.setDestLabels).
 */
export function destLabel(name: string | undefined, labels: ReadonlyMap<string, DestLabel>): string | null {
  if (!name) return null;
  const known = labels.get(name);
  if (known) return known.label;
  const m = /^cite\.(?:\d+@)?(.+)$/.exec(name);
  return m ? m[1] : null;
}

/** Words that come before a float or theorem number in its caption or heading. */
const NUMBER_WORDS: Record<string, string> = {
  float: "Figure|Fig\\.|Table|Tab\\.|Algorithm|Listing|Scheme|Chart|図|表|アルゴリズム|リスト",
  theorem:
    "Theorem|Lemma|Corollary|Proposition|Definition|Remark|Example|Conjecture|Claim|Assumption|Thm\\.|Lem\\.|Prop\\.|Cor\\.|Def\\.|定理|補題|系|命題|定義|注意|例|予想|仮定",
};

/**
 * The number hyperref put in a destination name ("section.3" -> "3", "equation.2.1" ->
 * "2.1"). hyperref numbers its anchors with its own counters, which match the printed
 * numbers of sections but not always those of equations, floats and theorems; for
 * those the number is used only if the target page prints it (see numberOnPage).
 */
export function nameNumber(name: string | undefined, tag: string | null): string | null {
  if (!name || !tag || tag.endsWith("*")) return null;
  const rest = name.slice(tag.length + 1);
  // "figure.caption.3" counts captions, not figures.
  if (!/^[0-9A-Za-z]{1,6}(\.[0-9A-Za-z]{1,6}){0,4}$/.test(rest) || !/\d|^[A-Z]/.test(rest)) return null;
  return rest;
}

/** Whether `text` (a page's text without spaces) prints `num` as a number of this kind. */
export function numberOnPage(text: string, kind: string, num: string): boolean {
  const n = num.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (kind === "equation") return new RegExp(`\\(${n}\\)`).test(text);
  const words = NUMBER_WORDS[kind];
  return !!words && new RegExp(`(?:${words})~?${n}(?![0-9]|\\.[0-9])`).test(text);
}

export class PreviewManager {
  private viewer: SanshoViewer;
  private windows = new Set<PreviewWindow>();
  private hoverTimer = 0;
  private hoverLink: HTMLAnchorElement | null = null;
  private off = false;

  constructor(viewer: SanshoViewer) {
    this.viewer = viewer;
    this.watchLinks(viewer.container);
    viewer.container.addEventListener("click", () => this.closeUnpinned(), true);
  }

  /** Off: hovering a link shows nothing. Windows the user has pinned stay open. */
  setOff(off: boolean) {
    this.off = off;
    this.hoverLink = null;
    if (off) this.closeUnpinned();
  }

  /** The reader turned the pages: turn those in the windows that stay open as well. */
  turned() {
    this.closeUnpinned();
    for (const w of this.windows) void w.turn();
  }

  closeAll() {
    for (const w of [...this.windows]) w.close();
  }

  /** Show previews for the links inside `el`: the document (no `from`) or a preview window. */
  watchLinks(el: HTMLElement, from?: PreviewWindow) {
    el.addEventListener("mouseover", (e) => this.onOver(e, from));
    el.addEventListener("mouseout", (e) => this.onOut(e, from));
  }

  /** A link inside a preview window was clicked: the main window goes there. */
  follow(dest: string | any[]) {
    this.closeUnpinned();
    void this.viewer.linkService.goToDestination(dest);
  }

  /** The mouse is on `w`: it and the windows it was opened from stay. */
  entered(w: PreviewWindow) {
    for (const x of lineage(w)) x.cancelHide();
  }

  /** The mouse has left `w`, or `w` is gone: the windows it was opened from may go, too. */
  left(w: PreviewWindow) {
    for (const x of lineage(w)) if (x.link !== this.hoverLink) x.scheduleHide();
  }

  /** Whether the mouse is on `w` or on a window opened from it, however far down. */
  inUse(w: PreviewWindow) {
    return [...this.windows].some((x) => x.busy && lineage(x).includes(w));
  }

  removed(w: PreviewWindow) {
    this.windows.delete(w);
    // Windows opened from this one go with it, unless the user has pinned them.
    for (const x of [...this.windows]) if (x.parent === w && !x.pinned) x.close();
    if (w.parent) this.left(w.parent);
  }

  /** Close the windows the user has not pinned, except `keep` and those it was opened from. */
  private closeUnpinned(keep?: PreviewWindow) {
    clearTimeout(this.hoverTimer);
    const kept = lineage(keep);
    for (const w of [...this.windows]) if (!w.pinned && !kept.includes(w)) w.close();
  }

  private linkFrom(e: Event) {
    return (e.target as HTMLElement).closest?.<HTMLAnchorElement>("a[href^=\"#\"]:not([href=\"#\"])") ?? null;
  }

  private onOver(e: MouseEvent, from?: PreviewWindow) {
    if (this.off) return;
    const a = this.linkFrom(e);
    if (!a || a === this.hoverLink) return;
    this.hoverLink = a;
    clearTimeout(this.hoverTimer);
    for (const w of this.windows) w.cancelHide();
    this.hoverTimer = window.setTimeout(() => void this.openFor(a, from), HOVER_DELAY);
  }

  private onOut(e: MouseEvent, from?: PreviewWindow) {
    const a = this.linkFrom(e);
    if (!a || a.contains(e.relatedTarget as Node)) return;
    this.hoverLink = null;
    clearTimeout(this.hoverTimer);
    // The window the link is in has its own mouseleave.
    const kept = lineage(from);
    for (const w of this.windows) if (!kept.includes(w)) w.scheduleHide();
  }

  private async openFor(a: HTMLAnchorElement, from?: PreviewWindow) {
    const doc = this.viewer.pdfDocument;
    if (!doc) return;
    const dest = parseDestHash(a.getAttribute("href") || "");
    if (dest == null) return;
    const target = await resolveDest(doc, dest);
    if (!target || this.hoverLink !== a || !a.isConnected) return;
    if (typeof dest === "string") target.name = dest;
    this.closeUnpinned(from);
    this.windows.add(new PreviewWindow(this.viewer, this, doc, target, a, from));
  }
}

/** `w`, the window it was opened from, the one that was opened from, and so on. */
function lineage(w?: PreviewWindow): PreviewWindow[] {
  const out: PreviewWindow[] = [];
  for (; w; w = w.parent) out.push(w);
  return out;
}

function parseDestHash(href: string): string | any[] | null {
  const i = href.indexOf("#");
  if (i < 0) return null;
  const raw = href.slice(i + 1);
  if (!raw) return null;
  let s: string;
  try {
    s = unescape(raw);
  } catch {
    s = raw;
  }
  if (s.startsWith("[")) {
    try {
      const v = JSON.parse(s);
      if (Array.isArray(v)) return v;
    } catch {
      /* not an explicit destination */
    }
  }
  if (/^page=\d+/.test(s)) {
    const n = parseInt(s.slice(5), 10);
    return [n - 1, { name: "Fit" }];
  }
  return s;
}

async function resolveDest(doc: PDFDocumentProxy, dest: string | any[]): Promise<Target | null> {
  try {
    const explicit = typeof dest === "string" ? await doc.getDestination(dest) : dest;
    if (!Array.isArray(explicit)) return null;
    const ref = explicit[0];
    let pageIndex: number;
    if (Number.isInteger(ref)) pageIndex = ref;
    else if (ref && typeof ref === "object") pageIndex = await doc.getPageIndex(ref);
    else return null;
    if (pageIndex < 0 || pageIndex >= doc.numPages) return null;
    const kind = explicit[1]?.name;
    let left: number | null = null;
    let top: number | null = null;
    if (kind === "XYZ") {
      left = explicit[2] ?? null;
      top = explicit[3] ?? null;
    } else if (kind === "FitH" || kind === "FitBH") {
      top = explicit[2] ?? null;
    } else if (kind === "FitR") {
      left = explicit[2] ?? null;
      top = explicit[5] ?? null;
    }
    return { pageIndex, left, top };
  } catch {
    return null;
  }
}

class PreviewWindow {
  pinned = false;
  /** The header or an edge is being held with the mouse. */
  private held = false;
  /** The link this window is for, and the preview window that link is in, if any. */
  readonly link: HTMLAnchorElement;
  readonly parent?: PreviewWindow;
  private viewer: SanshoViewer;
  private manager: PreviewManager;
  private doc: PDFDocumentProxy;
  private el: HTMLDivElement;
  private scroll: HTMLDivElement;
  private pagesEl: HTMLDivElement;
  private pageLabel: HTMLSpanElement;
  private info: HTMLSpanElement;
  private center: HTMLDivElement;
  private actions: HTMLDivElement;
  private zoomLabel: HTMLSpanElement;
  private pageEls: HTMLDivElement[] = [];
  private sizes: PageSize[] = [];
  private scale = 1; // PDF scale (1 = 100%)
  private defaultScale = 1;
  private turnedBy = 0; // degrees the reader has turned the pages
  private rendered = new Map<number, string>(); // pageIndex -> look it was rendered with
  private renderTasks = new Map<number, any>();
  private linked = new Set<number>(); // pages whose links are in place
  private dwellTimer = 0;
  private hideTimer = 0;
  private closed = false;
  private target: Target;
  /** Document key for the remembered zoom and size ("" when the PDF has no fingerprint). */
  private key: string;

  constructor(
    viewer: SanshoViewer,
    manager: PreviewManager,
    doc: PDFDocumentProxy,
    target: Target,
    link: HTMLAnchorElement,
    parent?: PreviewWindow,
  ) {
    this.viewer = viewer;
    this.manager = manager;
    this.link = link;
    this.parent = parent;
    this.doc = doc;
    this.target = target;
    this.key = doc.fingerprints[0] ?? "";
    const t = viewer.t;
    const f = viewer.features;

    this.pageLabel = h("span", { class: "sp-label sp-pv-pagelabel", title: t("pageNumber") });
    this.zoomLabel = h("span", { class: "sp-label sp-pv-zoomlabel", title: t("zoomLevel") });
    // Where the link points (tag, page, position), at the left end of the header. Drops
    // its parts when they do not fit (see fitInfo).
    this.info = h("span", { class: "sp-pv-info" });
    const noDrag = (b: HTMLElement) => {
      b.addEventListener("pointerdown", (e) => e.stopPropagation());
      return b;
    };
    const head = h(
      "div",
      { class: "sp-pv-head" },
      this.info,
      (this.center = h(
        "div",
        { class: "sp-pv-group" },
        noDrag(iconButton("pageUp", t("prevPage"), () => this.stepPage(-1))),
        this.pageLabel,
        noDrag(iconButton("pageDown", t("nextPage"), () => this.stepPage(1))),
        h("span", { class: "sp-sep" }),
        noDrag(iconButton("zoomOut", t("zoomOut"), () => this.setScale(this.scale / ZOOM_STEP))),
        this.zoomLabel,
        noDrag(iconButton("zoomIn", t("zoomIn"), () => this.setScale(this.scale * ZOOM_STEP))),
        noDrag(iconButton("zoomReset", t("zoomReset"), () => this.resetScale())),
      )),
      (this.actions = h(
        "div",
        { class: "sp-pv-group sp-pv-actions" },
        noDrag(iconButton("jump", t("jump"), () => this.jump())),
        f.previewNewTab ? noDrag(iconButton("newTab", t("newTab"), () => this.openElsewhere("tab"), "sp-btn-open")) : null,
        f.previewNewWindow ? noDrag(iconButton("newWindow", t("newWindow"), () => this.openElsewhere("window"), "sp-btn-open")) : null,
        // One place for two buttons: the pin until the window is pinned, then the close
        // button. The second click of a double click on the pin must not close the window.
        noDrag(iconButton("pin", t("pin"), () => this.pin(), "sp-pv-pin")),
        noDrag(iconButton("close", t("close"), (e) => e.detail < 2 && this.close(), "sp-pv-close")),
      )),
    );
    this.pagesEl = h("div", { class: "sp-pv-pages" });
    this.scroll = h("div", { class: "sp-pv-scroll" }, this.pagesEl);
    this.el = h("div", { class: "sp-pv", role: "dialog" }, head, this.scroll);
    for (const dir of ["n", "s", "e", "w", "ne", "nw", "se", "sw"]) {
      const handle = h("div", { class: "sp-pv-resize", "data-dir": dir });
      handle.addEventListener("pointerdown", (e) => this.startResize(e, dir));
      this.el.append(handle);
    }
    head.addEventListener("pointerdown", (e) => this.startMove(e));
    this.el.addEventListener("mouseenter", () => manager.entered(this));
    this.el.addEventListener("mouseleave", () => manager.left(this));
    manager.watchLinks(this.pagesEl, this);
    this.el.addEventListener(
      "wheel",
      (e) => {
        if (!(e.ctrlKey || e.metaKey)) return;
        e.preventDefault();
        this.setScale(this.scale * (e.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP));
      },
      { passive: false },
    );
    this.scroll.addEventListener("scroll", () => this.onScroll());
    enableAutoscroll(this.scroll, this.el);

    // Placement: below the link, inside the main area. The size is the one last given
    // to a preview of this document, if any.
    const main = viewer.main.getBoundingClientRect();
    const anchor = link.getBoundingClientRect();
    const prefs = this.prefs();
    const w = prefs.width
      ? clamp(prefs.width, 300, Math.max(300, main.width - 16))
      : clamp(Math.round(main.width * 0.55), 320, 720);
    const hgt = prefs.height
      ? clamp(prefs.height, 160, Math.max(160, main.height - 16))
      : clamp(Math.round(main.height * 0.42), 200, 520);
    let x = anchor.left - main.left;
    let y = anchor.bottom - main.top + LINK_GAP;
    if (y + hgt > main.height - 8) y = anchor.top - main.top - hgt - LINK_GAP;
    x = clamp(x, 8, Math.max(8, main.width - w - 8));
    y = clamp(y, 8, Math.max(8, main.height - hgt - 8));
    Object.assign(this.el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${hgt}px` });
    viewer.main.append(this.el);

    void this.init();
  }

  private async init() {
    const sizes = await getPageSizes(this.doc);
    if (this.closed) return;
    this.setSizes(sizes);
    this.scale = this.prefs().scale ?? this.defaultScale;
    this.pageEls = this.sizes.map((_, i) => h("div", { class: "sp-pv-page", "data-index": i }));
    this.pagesEl.replaceChildren(...this.pageEls);
    this.layout();
    this.scrollToTarget();
    void this.showInfo();
    new ResizeObserver(() => this.fitInfo()).observe(this.info.parentElement!);
    const from = Math.max(0, this.target.pageIndex - INITIAL_RANGE);
    const to = Math.min(this.sizes.length - 1, this.target.pageIndex + INITIAL_RANGE);
    for (let i = from; i <= to; i++) void this.renderPage(i);
    this.updateLabels();
  }

  private setSizes(sizes: PageSize[]) {
    this.turnedBy = this.viewer.rotation;
    this.sizes = sizes.map((s) => turnedSize(s, this.turnedBy));
    const avail = this.scroll.clientWidth - 16;
    this.defaultScale = clamp(avail / (this.sizes[this.target.pageIndex].width * CSS_UNITS), 0.1, 4);
  }

  private viewport(page: PDFPageProxy, scale: number) {
    return turnedViewport(page, scale, this.turnedBy);
  }

  /** The zoom and rotation pages are drawn with now. */
  private get look() {
    return `${this.scale}/${this.turnedBy}`;
  }

  /** Follow the main window's rotation, staying on the same page. */
  async turn() {
    const sizes = await getPageSizes(this.doc);
    if (this.closed || !this.pageEls.length || this.turnedBy === this.viewer.rotation) return;
    const i = this.currentIndex();
    const fitted = this.scale === this.defaultScale;
    this.setSizes(sizes);
    if (fitted) this.scale = this.defaultScale;
    this.dropDrawings();
    this.linked.clear();
    for (const el of this.pageEls) el.replaceChildren();
    this.layout();
    void this.placeMarker();
    this.scroll.scrollTop = this.pageEls[i].offsetTop - 6;
    this.renderVisible();
    this.updateLabels();
  }

  private dropDrawings() {
    for (const task of this.renderTasks.values()) task.cancel();
    this.renderTasks.clear();
    this.rendered.clear();
  }

  private layout() {
    const s = this.scale * CSS_UNITS;
    this.sizes.forEach((size, i) => {
      const el = this.pageEls[i];
      el.style.width = `${Math.round(size.width * s)}px`;
      el.style.height = `${Math.round(size.height * s)}px`;
    });
    this.zoomLabel.textContent = `${Math.round(this.scale * 100)}%`;
  }

  /** Convert a PDF point on a page to the scroll container's coordinates. */
  private async pointY(pageIndex: number, top: number | null): Promise<number> {
    const el = this.pageEls[pageIndex];
    if (top == null) return el.offsetTop;
    const page = await this.doc.getPage(pageIndex + 1);
    const vp = this.viewport(page, this.scale * CSS_UNITS);
    const [, y] = vp.convertToViewportPoint(this.target.left ?? 0, top);
    return el.offsetTop + y;
  }

  private async scrollToTarget() {
    const y = await this.pointY(this.target.pageIndex, this.target.top);
    this.scroll.scrollTop = Math.max(0, y - 28);
    await this.placeMarker();
  }

  /**
   * Orange triangle stuck to the left edge of the window, its apex pointing at the target
   * line. It scrolls with the pages vertically but stays at the edge when scrolled sideways.
   */
  private async placeMarker() {
    if (this.target.top == null) return;
    const y = await this.pointY(this.target.pageIndex, this.target.top);
    let m = this.pagesEl.querySelector<HTMLElement>(".sp-pv-target");
    if (!m) {
      m = h("div", { class: this.pinned ? "sp-pv-target sp-fade" : "sp-pv-target", "aria-hidden": "true" });
      this.pagesEl.append(m);
    }
    m.style.top = `${y}px`;
    m.style.left = `${this.scroll.scrollLeft}px`;
  }

  private onScroll() {
    const m = this.pagesEl.querySelector<HTMLElement>(".sp-pv-target");
    if (m) m.style.left = `${this.scroll.scrollLeft}px`;
    this.updateLabels();
    clearTimeout(this.dwellTimer);
    this.dwellTimer = window.setTimeout(() => this.renderVisible(), RENDER_DWELL);
  }

  private visibleRange(): [number, number] {
    const top = this.scroll.scrollTop;
    const bottom = top + this.scroll.clientHeight;
    let first = -1;
    let last = -1;
    for (let i = 0; i < this.pageEls.length; i++) {
      const el = this.pageEls[i];
      const a = el.offsetTop;
      const b = a + el.offsetHeight;
      if (b >= top && a <= bottom) {
        if (first < 0) first = i;
        last = i;
      } else if (a > bottom) break;
    }
    return [first, last];
  }

  private renderVisible() {
    const [first, last] = this.visibleRange();
    if (first < 0) return;
    for (let i = first; i <= last; i++) void this.renderPage(i);
    this.evict(first, last);
  }

  private evict(first: number, last: number) {
    if (this.rendered.size <= MAX_RENDERED) return;
    const far = [...this.rendered.keys()].sort((a, b) => dist(b) - dist(a));
    function dist(i: number) {
      return i < first ? first - i : i > last ? i - last : 0;
    }
    while (this.rendered.size > MAX_RENDERED && far.length) {
      const i = far.shift()!;
      this.rendered.delete(i);
      this.pageEls[i].querySelector("canvas")?.remove();
    }
  }

  private async renderPage(i: number) {
    const look = this.look;
    if (this.closed || this.rendered.get(i) === look) return;
    this.renderTasks.get(i)?.cancel();
    this.rendered.set(i, look);
    const page = await this.doc.getPage(i + 1);
    if (this.closed || this.look !== look) return;
    const ratio = window.devicePixelRatio || 1;
    const vp = this.viewport(page, this.scale * CSS_UNITS * ratio);
    const canvas = h("canvas");
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    const task = page.render({ canvas, viewport: vp } as any);
    this.renderTasks.set(i, task);
    try {
      await task.promise;
    } catch {
      if (this.rendered.get(i) === look) this.rendered.delete(i);
      return;
    } finally {
      if (this.renderTasks.get(i) === task) this.renderTasks.delete(i);
    }
    if (this.closed || this.look !== look) return;
    const el = this.pageEls[i];
    el.querySelector("canvas")?.remove();
    el.prepend(canvas);
    void this.addLinks(i, page);
  }

  /** Lay the page's links over its picture. Placed in percent, they fit every zoom. */
  private async addLinks(i: number, page: PDFPageProxy) {
    if (this.linked.has(i)) return;
    this.linked.add(i);
    const { linkService } = this.viewer;
    const turn = this.turnedBy;
    const vp = this.viewport(page, 1);
    const links: HTMLElement[] = [];
    for (const n of await page.getAnnotations().catch(() => [])) {
      if (n.subtype !== "Link" || !(n.dest || n.url)) continue;
      const a = h("a", { class: "sp-pv-link" });
      if (n.dest) {
        a.href = linkService.getDestinationHash(n.dest);
        a.addEventListener("click", (e) => {
          e.preventDefault();
          this.manager.follow(n.dest);
        });
      } else linkService.addLinkAttributes(a, n.url, n.newWindow);
      const [x1, y1] = vp.convertToViewportPoint(n.rect[0], n.rect[1]);
      const [x2, y2] = vp.convertToViewportPoint(n.rect[2], n.rect[3]);
      Object.assign(a.style, {
        left: `${(Math.min(x1, x2) / vp.width) * 100}%`,
        top: `${(Math.min(y1, y2) / vp.height) * 100}%`,
        width: `${(Math.abs(x2 - x1) / vp.width) * 100}%`,
        height: `${(Math.abs(y2 - y1) / vp.height) * 100}%`,
      });
      links.push(a);
    }
    if (!this.closed && turn === this.turnedBy) this.pageEls[i].append(...links);
  }

  private prefs(): PreviewPrefs {
    return (this.key && this.viewer.previewMemory.get(this.key)) || {};
  }

  private remember(change: PreviewPrefs) {
    if (!this.key) return;
    this.viewer.previewMemory.set(this.key, { ...this.prefs(), ...change });
  }

  /** Back to fitting the page width; later previews of this document do the same. */
  private resetScale() {
    this.setScale(this.defaultScale, false);
    this.remember({ scale: undefined });
  }

  private setScale(s: number, remember = true) {
    s = clamp(s, 0.1, 8);
    if (remember) this.remember({ scale: s });
    if (Math.abs(s - this.scale) < 1e-6) return;
    const ratio = s / this.scale;
    const cy = this.scroll.scrollTop + this.scroll.clientHeight / 2;
    const cx = this.scroll.scrollLeft + this.scroll.clientWidth / 2;
    this.scale = s;
    this.dropDrawings();
    this.layout();
    void this.placeMarker();
    this.scroll.scrollTop = cy * ratio - this.scroll.clientHeight / 2;
    this.scroll.scrollLeft = cx * ratio - this.scroll.clientWidth / 2;
    // Keep what was on screen visible (scaled by CSS) until it is redrawn.
    this.renderVisible();
  }

  private currentIndex() {
    const probe = this.scroll.scrollTop + Math.min(40, this.scroll.clientHeight / 3);
    for (let i = 0; i < this.pageEls.length; i++) {
      const el = this.pageEls[i];
      if (el.offsetTop + el.offsetHeight > probe) return i;
    }
    return Math.max(0, this.pageEls.length - 1);
  }

  /** Fill in the target's tag, page and position. */
  private async showInfo() {
    const t = this.viewer.t;
    const { pageIndex, top, name } = this.target;
    let label = String(pageIndex + 1);
    try {
      const labels = await this.doc.getPageLabels();
      if (labels?.[pageIndex]) label = labels[pageIndex];
    } catch {
      /* no page labels */
    }
    let pct: number | null = null;
    if (top != null) {
      const page = await this.doc.getPage(pageIndex + 1);
      const vp = page.getViewport({ scale: 1 });
      const [, y] = vp.convertToViewportPoint(this.target.left ?? 0, top);
      pct = clamp(Math.round((y / vp.height) * 100), 0, 100);
    }
    if (this.closed) return;
    const tag = destTag(name);
    // The name used in the .tex file (citation key or \label), shown after the number.
    const texLabel = destLabel(name, this.viewer.destLabels);
    const num = await this.targetNumber(tag);
    if (this.closed) return;
    const parts: HTMLElement[] = [];
    if (tag) parts.push(h("span", { class: "sp-pv-tag", "data-part": "tag", "data-kind": tagKind(tag) }, tag));
    if (num) parts.push(h("span", { class: "sp-pv-num", "data-part": "num" }, num));
    if (texLabel) parts.push(h("span", { class: "sp-pv-label", "data-part": "label" }, `(${texLabel})`));
    parts.push(h("span", { class: "sp-pv-where", "data-part": "page" }, t("targetPage").replace("{page}", label)));
    if (pct != null) parts.push(h("span", { class: "sp-pv-where", "data-part": "pos" }, t("targetPos").replace("{pct}", String(pct))));
    const full = [
      num ? `${t("targetNumber")}: ${num}` : "",
      texLabel ? `${t("targetLabel")}: ${texLabel}` : "",
      tag ? `${t("targetTag")}: ${name}` : "",
      t("targetPageFull").replace("{page}", label),
      pct != null ? t("targetPosFull").replace("{pct}", String(pct)) : "",
    ].filter(Boolean);
    this.info.title = full.join("\n");
    this.info.replaceChildren(...parts);
    this.fitInfo();
  }

  /**
   * The target's printed number: from the .aux file when the host read it, otherwise from
   * the destination name when that is known to be, or seen to be, the printed number.
   */
  private async targetNumber(tag: string | null): Promise<string | null> {
    const { name, pageIndex } = this.target;
    const known = name ? this.viewer.destLabels.get(name) : undefined;
    if (known) return known.number ?? null;
    const num = nameNumber(name, tag);
    if (!num) return null;
    const kind = tagKind(tag!);
    // Parts are usually printed in Roman numerals ("Part I" for "part.1").
    if (kind === "section" && !/^part$/i.test(tag!)) return num;
    if (kind !== "equation" && kind !== "float" && kind !== "theorem") return null;
    try {
      const content = await (await this.doc.getPage(pageIndex + 1)).getTextContent();
      const text = content.items.map((it: any) => it.str ?? "").join("").replace(/\s+/g, "");
      return numberOnPage(text, kind, num) ? num : null;
    } catch {
      return null;
    }
  }

  /** Hide parts of the target info that do not fit: position, label, number, tag, then page. */
  private fitInfo() {
    const parts = [...this.info.querySelectorAll<HTMLElement>("[data-part]")];
    for (const p of parts) p.hidden = false;
    const px = (v: string) => parseFloat(v) || 0;
    const style = getComputedStyle(this.info);
    const pad = px(style.paddingLeft) + px(style.paddingRight);
    // The middle group is centred while the info fits beside it; a longer info pushes it
    // to the right, up to the buttons at the right end.
    const head = this.info.parentElement!;
    const hs = getComputedStyle(head);
    const actions = [...this.actions.children].reduce((w, b) => w + (b as HTMLElement).offsetWidth, 0);
    const free = () => head.clientWidth - px(hs.paddingLeft) - px(hs.paddingRight) - this.center.offsetWidth - actions - pad - 8;
    // In a very narrow window the buttons matter more than the page and zoom figures.
    head.classList.remove("sp-narrow");
    if (free() < 0) head.classList.add("sp-narrow");
    const room = free();
    const gap = parseFloat(style.columnGap) || 0;
    const needed = () => {
      const shown = parts.filter((p) => !p.hidden);
      return shown.reduce((w, p) => w + p.offsetWidth, 0) + gap * Math.max(0, shown.length - 1);
    };
    for (const key of ["pos", "label", "num", "tag", "page"]) {
      if (needed() <= room) break;
      const p = parts.find((x) => x.dataset.part === key);
      if (p) p.hidden = true;
    }
    this.info.style.minWidth = `${Math.max(0, Math.min(Math.ceil(needed()), room) + pad)}px`;
  }

  private updateLabels() {
    if (!this.pageEls.length) return;
    this.pageLabel.textContent = `${this.currentIndex() + 1} / ${this.pageEls.length}`;
  }

  private stepPage(d: number) {
    const i = clamp(this.currentIndex() + d, 0, this.pageEls.length - 1);
    this.scroll.scrollTop = this.pageEls[i].offsetTop - 6;
  }

  /** Location at the top-left of the preview's visible area. */
  private async location(): Promise<ViewLocation> {
    const i = this.currentIndex();
    const el = this.pageEls[i];
    const page = await this.doc.getPage(i + 1);
    const vp = this.viewport(page, this.scale * CSS_UNITS);
    const x = this.scroll.scrollLeft - el.offsetLeft;
    const y = this.scroll.scrollTop - el.offsetTop;
    const [left, top] = vp.convertToPdfPoint(Math.max(0, x), Math.max(0, y));
    return { page: i + 1, left, top, scale: this.scale, rotation: this.turnedBy || undefined };
  }

  private async jump() {
    const loc = await this.location();
    void this.viewer.linkService.goToDestination([loc.page - 1, { name: "XYZ" }, loc.left ?? null, loc.top ?? null, null]);
  }

  private async openElsewhere(target: "tab" | "window") {
    this.pin();
    this.viewer.openView(target, await this.location());
  }

  /** Keep the window open until it is closed by hand. Moving or resizing it does this too. */
  pin() {
    this.pinned = true;
    this.el.classList.add("sp-pinned");
    // Once the window stays open, the target marker has done its job: let it fade away.
    this.el.querySelector(".sp-pv-target")?.classList.add("sp-fade");
    this.cancelHide();
  }

  /** The mouse is on this window, or is dragging it. */
  get busy() {
    return this.held || this.el.matches(":hover");
  }

  scheduleHide() {
    if (this.pinned || this.held) return;
    clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(() => {
      if (!this.pinned && !this.manager.inUse(this)) this.close();
    }, HIDE_DELAY);
  }

  cancelHide() {
    clearTimeout(this.hideTimer);
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.hideTimer);
    clearTimeout(this.dwellTimer);
    for (const task of this.renderTasks.values()) task.cancel();
    this.el.remove();
    this.manager.removed(this);
  }

  /**
   * Follow the pointer from a press on the header or an edge until it is released. The
   * pressed element captures the pointer, so nothing it passes over reacts meanwhile.
   */
  private drag(e: PointerEvent, onMove: (dx: number, dy: number) => void, onEnd?: () => void) {
    if (e.button !== 0 || this.held) return;
    const grip = e.currentTarget as HTMLElement;
    const sx = e.clientX;
    const sy = e.clientY;
    let moved = false;
    this.held = true;
    this.cancelHide();
    grip.setPointerCapture(e.pointerId);
    const move = (m: PointerEvent) => {
      if (m.pointerId !== e.pointerId) return;
      const dx = m.clientX - sx;
      const dy = m.clientY - sy;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 3) return;
      if (!moved) {
        moved = true;
        this.pin();
      }
      onMove(dx, dy);
    };
    // Also ends the drag when the browser takes the pointer away (lost capture).
    const end = (m: PointerEvent) => {
      if (m.pointerId !== e.pointerId) return;
      grip.removeEventListener("pointermove", move);
      grip.removeEventListener("lostpointercapture", end);
      this.held = false;
      if (moved) {
        this.renderVisible();
        onEnd?.();
      }
    };
    grip.addEventListener("pointermove", move);
    grip.addEventListener("lostpointercapture", end);
  }

  private startMove(e: PointerEvent) {
    const left = this.el.offsetLeft;
    const top = this.el.offsetTop;
    const main = this.viewer.main;
    this.drag(e, (dx, dy) => {
      const x = clamp(left + dx, -this.el.offsetWidth + 60, main.clientWidth - 60);
      const y = clamp(top + dy, 0, main.clientHeight - 30);
      this.el.style.left = `${x}px`;
      this.el.style.top = `${y}px`;
    });
  }

  private startResize(e: PointerEvent, dir: string) {
    const r = { l: this.el.offsetLeft, t: this.el.offsetTop, w: this.el.offsetWidth, h: this.el.offsetHeight };
    const minW = 300;
    const minH = 160;
    this.drag(e, (dx, dy) => {
      let { l, t, w, h: hh } = r;
      if (dir.includes("e")) w = Math.max(minW, r.w + dx);
      if (dir.includes("s")) hh = Math.max(minH, r.h + dy);
      if (dir.includes("w")) {
        w = Math.max(minW, r.w - dx);
        l = r.l + (r.w - w);
      }
      if (dir.includes("n")) {
        hh = Math.max(minH, r.h - dy);
        t = r.t + (r.h - hh);
      }
      Object.assign(this.el.style, { left: `${l}px`, top: `${t}px`, width: `${w}px`, height: `${hh}px` });
    }, () => this.remember({ width: this.el.offsetWidth, height: this.el.offsetHeight }));
  }
}
