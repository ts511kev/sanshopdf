import { pdfjsLib } from "./pdfjs";
import { EventBus, PDFViewer, PDFLinkService, PDFFindController, PDFHistory, LinkTarget } from "./viewer-components";
import { createTranslator, type T } from "./i18n";
import { h, iconButton, setPressed, clamp } from "./dom";
import { icons } from "./icons";
import { browserFiles } from "./files";
import { Sidebar } from "./sidebar";
import { enableAutoscroll } from "./autoscroll";
import { PreviewManager } from "./preview";
import { printDocument } from "./print";
import { showHelp } from "./dialogs";
import { fixAnnotationIcons } from "./annotation-icons";
import { AnimationManager } from "./animations";
import { CommentManager } from "./comments";
import { PdfjsL10n } from "./pdfjs-l10n";
import { defaultOpenView, readChildRequest } from "./child-view";
import { toBytes } from "./bytes";
import { localPreviewMemory, type PreviewMemory } from "./preview-memory";
import { forgetDocument, rememberDocument, rememberedLocation, rememberLocation, restoreSession, startSession } from "./session";
import {
  defaultFeatures,
  type DestLabel,
  type DocumentSource,
  type Features,
  type FileAdapter,
  type Spread,
  type ViewLocation,
  type ViewerOptions,
} from "./types";

const { AnnotationEditorType, AnnotationEditorParamsType } = pdfjsLib;

type Tool = "select" | "text" | "marker" | "pen";

type MenuItem = "-" | { label: string; key?: string; disabled?: boolean; run: () => void };

/** Copy text; the async clipboard may be unavailable in embedded views (VS Code webviews). */
function copyText(text: string) {
  const put = (e: ClipboardEvent) => {
    e.clipboardData?.setData("text/plain", text);
    e.preventDefault();
  };
  document.addEventListener("copy", put, { once: true });
  let done = false;
  try {
    done = document.execCommand("copy");
  } catch {
    /* fall back to the clipboard API */
  }
  document.removeEventListener("copy", put);
  if (!done) void navigator.clipboard?.writeText(text).catch(() => {});
}

const TOOL_MODE: Record<Tool, number> = {
  select: AnnotationEditorType.NONE,
  text: AnnotationEditorType.FREETEXT,
  marker: AnnotationEditorType.HIGHLIGHT,
  pen: AnnotationEditorType.INK,
};

/** Annotations that can be picked in select mode, as drawn by pdf.js, and their tool. */
const PICKABLE: [selector: string, tool: Exclude<Tool, "select">][] = [
  [".annotationEditorLayer > .inkEditor, .annotationLayer > section.inkAnnotation", "pen"],
  [".annotationEditorLayer > .highlightEditor, .annotationLayer > section.highlightAnnotation", "marker"],
  [".annotationEditorLayer > .freeTextEditor, .annotationLayer > section.freeTextAnnotation", "text"],
];

const DEFAULT_COLORS: Record<Tool, string> = {
  select: "#000000",
  text: "#000000",
  marker: "#ffff98",
  pen: "#e0321f",
};

/** Page layouts in the order the button goes through them; the index is pdf.js's SpreadMode. */
const SPREADS: Spread[] = ["single", "pairs", "cover"];

const DEFAULT_SCALE = "auto";
const ZOOM_PRESETS = [50, 75, 100, 125, 150, 200, 300, 400];
const MIN_SCALE = 0.1;
const MAX_SCALE = 10;

export class SanshoViewer {
  readonly root: HTMLElement;
  readonly t: T;
  readonly features: Features;
  readonly previewMemory: PreviewMemory;
  /** \label names and numbers by destination name, for the reference preview (see setDestLabels). */
  destLabels: ReadonlyMap<string, DestLabel> = new Map();
  readonly eventBus: InstanceType<typeof EventBus>;
  readonly linkService: InstanceType<typeof PDFLinkService>;
  readonly pdfViewer: InstanceType<typeof PDFViewer>;
  readonly findController: InstanceType<typeof PDFFindController>;
  readonly history: InstanceType<typeof PDFHistory>;
  readonly container: HTMLDivElement;
  readonly main: HTMLDivElement;

  pdfDocument: pdfjsLib.PDFDocumentProxy | null = null;
  source: DocumentSource | null = null;

  private opts: ViewerOptions;
  private files: FileAdapter;
  /** Set once a document has been opened (the remembered position applies to the first). */
  private opened = false;
  /** Whether this view's position is the one to start from the next time (see `open`). */
  private keepsPosition = true;
  private positionTimer = 0;
  /** False from the moment a document replaces another until its position is set. */
  private placed = false;
  /** Task of a document still being opened. */
  private loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;
  /** Task of the document on screen. */
  private animations = new AnimationManager();
  private docTask: pdfjsLib.PDFDocumentLoadingTask | null = null;
  private sidebar: Sidebar;
  private preview: PreviewManager;
  private el: Record<string, HTMLElement> = {};
  private tool: Tool = "select";
  private colors: Record<Tool, string> = { ...DEFAULT_COLORS };
  private dirty = false;
  /** PDF.js's AnnotationEditorUIManager of the open document. */
  private editorManager: any = null;
  private toastTimer = 0;
  private findBar: HTMLDivElement;
  private findInput: HTMLInputElement;
  private findStatus: HTMLSpanElement;

  constructor(opts: ViewerOptions) {
    this.opts = opts;
    this.t = createTranslator(opts.locale);
    this.features = { ...defaultFeatures, ...opts.features };
    // An edition that cannot save cannot overwrite either.
    this.features.overwrite &&= this.features.save;
    this.previewMemory = opts.previewMemory ?? localPreviewMemory();
    this.files = opts.files ?? browserFiles;

    const res = opts.resources;
    pdfjsLib.GlobalWorkerOptions.workerSrc = res.workerSrc;

    this.root = h("div", { class: "sp-root" });
    this.container = h("div", { class: "sp-viewerContainer", tabindex: 0 }, h("div", { class: "pdfViewer" }));
    this.main = h("div", { class: "sp-main" }, this.container);
    this.findInput = h("input", { class: "sp-input", type: "search", placeholder: this.t("findPlaceholder") });
    this.findStatus = h("span", { class: "sp-label" });
    this.findBar = this.buildFindBar();
    this.main.append(this.findBar);

    const toolbar = this.buildToolbar();
    const body = h("div", { class: "sp-body" });
    this.root.append(toolbar, body);
    opts.container.append(this.root);

    this.eventBus = new EventBus();
    this.linkService = new PDFLinkService({
      eventBus: this.eventBus,
      externalLinkTarget: LinkTarget.BLANK,
      externalLinkRel: "noopener noreferrer nofollow",
    });
    this.findController = new PDFFindController({ eventBus: this.eventBus, linkService: this.linkService });
    this.pdfViewer = new PDFViewer({
      container: this.container,
      eventBus: this.eventBus,
      linkService: this.linkService,
      findController: this.findController,
      annotationEditorMode: this.features.annotate ? AnnotationEditorType.NONE : AnnotationEditorType.DISABLE,
      annotationEditorHighlightColors: "yellow=#FFFF98,green=#53FFBC,blue=#80EBFF,pink=#FFCBE6,red=#FF4F5F",
      enableAutoLinking: true,
      l10n: new PdfjsL10n(opts.locale),
      // Comments can be edited only where annotations can be saved.
      commentManager: this.features.annotate ? new CommentManager(this.root, (k) => this.t(k)) : undefined,
    } as any);
    this.linkService.setViewer(this.pdfViewer);
    this.history = new PDFHistory({ eventBus: this.eventBus, linkService: this.linkService });
    this.linkService.setHistory(this.history);

    this.sidebar = new Sidebar(this);
    body.append(this.sidebar.el, this.main);
    this.preview = new PreviewManager(this);

    this.bindEvents();
    this.showEmpty(true);

    const session = opts.session !== false;
    const childId = /[#&]sp-child=([a-z0-9]+)/.exec(location.hash)?.[1];
    if (session) startSession(childId);
    const restore = () => {
      if (session && opts.restoreOnStart !== false) void this.restoreSession();
    };
    const child = readChildRequest();
    if (child) child.then((req) => (req ? this.open(req.source, req.location) : restore()));
    else restore();
  }

  /** Reopen what this tab showed before a reload (see session.ts). */
  private async restoreSession() {
    const r = await restoreSession();
    if (!r || this.pdfDocument || this.loadingTask) return;
    if (r.ready) {
      const src = await r.open(false);
      if (src && !this.pdfDocument && !this.loadingTask) await this.show(src, r.location);
      return;
    }
    // The browser wants the user's permission to read the file again: offer a button.
    const empty = this.main.querySelector(".sp-empty");
    if (!empty) return;
    const btn = h("button", { type: "button", class: "sp-reopen" }, this.t("reopen").replace("{name}", r.name));
    btn.addEventListener("click", async () => {
      const src = await r.open(true);
      if (src) {
        btn.remove();
        await this.show(src, r.location);
      }
    });
    empty.append(btn);
  }

  /** True when this page was opened as a view of another viewer's document. */
  static isChildView() {
    return /[#&]sp-child=/.test(location.hash);
  }

  // ---------------------------------------------------------------- loading

  /**
   * Open a document where the reader left it, or at `location`. Views opened at a given
   * location show a detail beside the reader's own, so they do not change where that was.
   */
  async open(source: DocumentSource, location?: ViewLocation) {
    this.savePosition();
    this.keepsPosition = !location;
    await this.show(source, location);
  }

  private async show(source: DocumentSource, location?: ViewLocation) {
    // Hosts may hand over the bytes in other forms (see bytes.ts); keep a Uint8Array.
    source = { ...source, data: toBytes(source.data) };
    this.showLoading(true);
    if (this.loadingTask && this.loadingTask !== this.docTask) void this.loadingTask.destroy();
    const res = this.opts.resources;
    const params: any = {
      data: source.data.slice(),
      cMapUrl: res.cMapUrl,
      cMapPacked: true,
      standardFontDataUrl: res.standardFontDataUrl,
      wasmUrl: res.wasmUrl,
      iccUrl: res.iccUrl,
      isEvalSupported: false,
      enableXfa: false,
    };
    if (res.readResource) {
      const read = res.readResource;
      params.useWorkerFetch = false;
      params.cMapUrl ??= "sp-resource:cmaps/";
      params.standardFontDataUrl ??= "sp-resource:standard_fonts/";
      params.wasmUrl ??= "sp-resource:wasm/";
      params.BinaryDataFactory = class {
        constructor(_: unknown) {}
        fetch({ kind, filename }: { kind: any; filename: string }) {
          return read(kind, filename);
        }
      };
    }
    const task = pdfjsLib.getDocument(params);
    this.loadingTask = task;
    task.onPassword = (update: (p: string) => void) => {
      const pw = prompt(this.t("password"));
      if (pw === null) task.destroy();
      else update(pw);
    };

    let doc: pdfjsLib.PDFDocumentProxy;
    try {
      doc = await task.promise;
    } catch (e) {
      if (this.loadingTask === task) {
        this.showLoading(false);
        this.toast(this.t("loadError"));
      }
      console.error(e);
      return;
    }
    if (this.loadingTask !== task) {
      void task.destroy();
      return;
    }

    const oldTask = this.docTask;
    this.docTask = task;
    this.loadingTask = null;
    this.preview.closeAll();
    this.placed = false;
    this.pdfDocument = doc;
    this.source = source;
    this.setDirty(false);
    this.showEmpty(false);

    // Wait for "pagesinit" (first page laid out); pagesPromise and animation frames can
    // stall while the tab is in the background.
    const pagesInit = new Promise<void>((resolve) => {
      const on = () => {
        this.eventBus.off("pagesinit", on);
        resolve();
      };
      this.eventBus.on("pagesinit", on);
    });
    this.animations.setDocument(doc);
    this.pdfViewer.setDocument(doc);
    this.linkService.setDocument(doc);
    this.history.initialize({ fingerprint: doc.fingerprints[0] ?? source.name, resetHistory: true, updateUrl: false });
    this.findController.setDocument(doc);
    this.sidebar.setDocument(doc);
    this.el.pageCount.textContent = `/ ${doc.numPages}`;
    (this.el.pageInput as HTMLInputElement).max = String(doc.numPages);

    const storage = doc.annotationStorage as any;
    storage.onSetModified = () => this.setDirty(true);
    storage.onResetModified = () => this.setDirty(false);

    if (typeof document !== "undefined" && !SanshoViewer.isChildView()) document.title = source.name;
    if (this.opts.session !== false) {
      // Documents with an address are reopened from it; others are kept for reloading.
      if (source.url) void forgetDocument();
      else void rememberDocument(source);
      if (!location && !this.opened) location = rememberedLocation(source.name);
    }
    location ??= this.previewMemory.get(doc.fingerprints[0] ?? "")?.view;
    this.opened = true;
    this.main.querySelector(".sp-reopen")?.remove();
    if (oldTask) void oldTask.destroy();

    await pagesInit;
    if (this.pdfDocument !== doc) return;
    this.setSpread(location?.spread ?? "single");
    this.setRotation(location?.rotation ?? 0);
    void this.currentPageDrawn(3000).then(() => {
      if (this.pdfDocument === doc) this.showLoading(false);
    });
    if (location) {
      if (location.scaleValue) this.pdfViewer.currentScaleValue = location.scaleValue;
      else if (location.scale) this.pdfViewer.currentScale = location.scale;
      else this.pdfViewer.currentScaleValue = DEFAULT_SCALE;
      this.goTo(location);
      this.settle(doc, location);
    } else {
      this.pdfViewer.currentScaleValue = DEFAULT_SCALE;
    }
    this.placed = true;
    this.setTool(this.tool);
    this.opts.onDocumentChanged?.(source);
  }

  /**
   * pdf.js takes every page to be as large as the first until it has read them all, so in
   * a document of mixed sizes the position shifts then: go to `location` once more, unless
   * the reader has started to move.
   */
  private settle(doc: pdfjsLib.PDFDocumentProxy, location: ViewLocation) {
    const moves = new AbortController();
    for (const type of ["wheel", "pointerdown", "keydown"])
      this.root.addEventListener(type, () => moves.abort(), { capture: true, passive: true, signal: moves.signal });
    void this.pdfViewer.pagesPromise?.then(() => {
      if (!moves.signal.aborted && this.pdfDocument === doc && !this.pdfViewer.hasEqualPageSizes) this.goTo(location);
      moves.abort();
    });
  }

  /** Re-open the current document from new bytes, keeping the view position. */
  async reload(data: Uint8Array) {
    if (!this.source) return;
    const at = this.currentLocation();
    // Keep the zoom as chosen ("auto", "page-width" or a number), not just its current value.
    const loc = at ? { ...at, scaleValue: String(this.pdfViewer.currentScaleValue) } : null;
    this.setBusy(true);
    // Keep a picture of the current pages on top until the new ones are drawn, so the
    // view does not go blank while the new version loads.
    const cover = this.coverView();
    try {
      const before = this.pdfDocument;
      await this.show({ ...this.source, data }, loc ?? undefined);
      if (this.pdfDocument !== before) await this.currentPageDrawn(4000);
    } finally {
      cover?.remove();
      this.setBusy(false);
    }
  }

  /** Show or hide the turning reload mark in the toolbar. */
  setBusy(on: boolean) {
    this.el.busy.hidden = !on;
  }

  /** A still picture of the visible pages, laid over the viewer. */
  private coverView(): HTMLElement | null {
    const box = this.container.getBoundingClientRect();
    if (!box.width || !box.height) return null;
    const host = this.main.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const canvas = document.createElement("canvas");
    canvas.className = "sp-cover";
    canvas.width = Math.round(box.width * ratio);
    canvas.height = Math.round(box.height * ratio);
    Object.assign(canvas.style, {
      left: `${box.left - host.left}px`,
      top: `${box.top - host.top}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
    });
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.scale(ratio, ratio);
    ctx.fillStyle = getComputedStyle(this.container).backgroundColor || "#808080";
    ctx.fillRect(0, 0, box.width, box.height);
    for (const page of this.container.querySelectorAll<HTMLElement>(".page")) {
      const r = page.getBoundingClientRect();
      if (r.bottom < box.top || r.top > box.bottom || r.right < box.left || r.left > box.right) continue;
      const x = r.left - box.left;
      const y = r.top - box.top;
      const src = page.querySelector<HTMLCanvasElement>(".canvasWrapper canvas");
      // Dark mode inverts pages with a CSS filter; draw them the same way.
      const filter = getComputedStyle(page).filter;
      ctx.filter = filter && filter !== "none" ? filter : "none";
      if (src && src.width) ctx.drawImage(src, x, y, r.width, r.height);
      else {
        ctx.fillStyle = "#fff";
        ctx.fillRect(x, y, r.width, r.height);
      }
      ctx.filter = "none";
    }
    this.main.append(canvas);
    return canvas;
  }

  /** Resolves once the page in view has been drawn (or after `ms`). */
  private currentPageDrawn(ms: number) {
    return new Promise<void>((resolve) => {
      const want = this.pdfViewer.currentPageNumber;
      const timer = setTimeout(finish, ms);
      const on = (e: any) => {
        if (e.pageNumber === want) finish();
      };
      function finish() {
        clearTimeout(timer);
        bus.off("pagerendered", on);
        resolve();
      }
      const bus = this.eventBus;
      bus.on("pagerendered", on);
    });
  }

  /** Keep the view position for reloading (see session.ts) and for opening the PDF again. */
  private savePosition() {
    // Not while a document is being opened: the view is not where the reader left it yet.
    if (!this.source || !this.pdfDocument || !this.placed) return;
    clearTimeout(this.positionTimer);
    const at = this.currentLocation();
    if (!at) return;
    const loc = { ...at, scaleValue: String(this.pdfViewer.currentScaleValue) };
    if (this.opts.session !== false) rememberLocation(this.source.name, loc);
    const key = this.pdfDocument.fingerprints[0];
    if (!key || !this.keepsPosition || SanshoViewer.isChildView()) return;
    this.previewMemory.set(key, { ...this.previewMemory.get(key), view: loc });
  }

  currentLocation(): ViewLocation | null {
    if (!this.pdfDocument) return null;
    const pageNumber = this.pdfViewer.currentPageNumber;
    const view = this.pdfViewer.getPageView(pageNumber - 1);
    const spread = this.spread === "single" ? undefined : this.spread;
    const layout = { spread, rotation: this.rotation || undefined };
    if (!view?.viewport) return { page: pageNumber, scale: this.pdfViewer.currentScale, ...layout };
    const rect = view.div.getBoundingClientRect();
    const crect = this.container.getBoundingClientRect();
    const [left, top] = view.viewport.convertToPdfPoint(crect.left - rect.left, crect.top - rect.top);
    return { page: pageNumber, left, top, scale: this.pdfViewer.currentScale, ...layout };
  }

  goTo(loc: ViewLocation) {
    if (!this.pdfDocument) return;
    const pageNumber = clamp(loc.page, 1, this.pdfDocument.numPages);
    if (loc.top == null) {
      this.pdfViewer.scrollPageIntoView({ pageNumber });
      return;
    }
    this.pdfViewer.scrollPageIntoView({
      pageNumber,
      destArray: [null, { name: "XYZ" }, loc.left ?? null, loc.top, null],
      allowNegativeOffset: true,
    });
  }

  /** Scroll to a point given in PDF units with the origin at the page's top-left, and flash a marker. */
  showPosition(page: number, x: number, yFromTop: number) {
    if (!this.pdfDocument) return;
    const view = this.pdfViewer.getPageView(page - 1);
    const vb = view?.pdfPage?.view ?? [0, 0, 612, 792];
    const y = vb[3] - yFromTop;
    this.pdfViewer.scrollPageIntoView({
      pageNumber: page,
      destArray: [null, { name: "XYZ" }, null, y + 40, null],
      allowNegativeOffset: true,
    });
    requestAnimationFrame(() => {
      const v = this.pdfViewer.getPageView(page - 1);
      if (!v?.viewport) return;
      const [vx, vy] = v.viewport.convertToViewportPoint(x, y);
      const mark = h("div", {
        style: `position:absolute;left:${vx - 14}px;top:${vy - 14}px;width:28px;height:28px;border-radius:50%;border:3px solid #d97757;z-index:9;pointer-events:none;transition:opacity 1.2s;`,
      });
      v.div.append(mark);
      // On turned pages the line is a column, which the scrolling above does not look for.
      if (this.rotation) mark.scrollIntoView({ block: "center", inline: "center" });
      setTimeout(() => (mark.style.opacity = "0"), 900);
      setTimeout(() => mark.remove(), 2200);
    });
  }

  // ---------------------------------------------------------------- toolbar

  private buildToolbar() {
    const t = this.t;
    const f = this.features;
    const el = this.el;
    const sep = () => h("span", { class: "sp-sep" });

    el.sidebar = iconButton("sidebar", t("sidebar"), () => this.sidebar.toggle());
    el.open = iconButton("open", t("open"), () => void this.pickAndOpen());
    el.save = iconButton("save", t("save"), () => void this.save(false));
    el.saveAs = iconButton("saveAs", t("saveAs"), () => void this.save(true));
    el.print = iconButton("print", t("print"), () => void this.print());
    el.back = iconButton("back", t("back"), () => this.history.back());
    el.forward = iconButton("forward", t("forward"), () => this.history.forward());
    el.prevPage = iconButton("pageUp", t("prevPage"), () => this.pdfViewer.previousPage());
    el.nextPage = iconButton("pageDown", t("nextPage"), () => this.pdfViewer.nextPage());
    el.pageInput = h("input", {
      class: "sp-input sp-pagenum",
      type: "number",
      min: 1,
      value: 1,
      title: t("pageNumber"),
      "aria-label": t("pageNumber"),
      onchange: (e: Event) => {
        const v = parseInt((e.target as HTMLInputElement).value, 10);
        if (this.pdfDocument && v >= 1 && v <= this.pdfDocument.numPages) this.pdfViewer.currentPageNumber = v;
      },
    });
    el.pageCount = h("span", { class: "sp-label" }, "/ 0");
    el.zoomOut = iconButton("zoomOut", t("zoomOut"), () => this.zoom(-1));
    el.zoomLabel = this.buildZoomSelect();
    el.zoomIn = iconButton("zoomIn", t("zoomIn"), () => this.zoom(1));
    el.zoomReset = iconButton("zoomReset", t("zoomReset"), () => this.resetZoom());

    el.rotate = iconButton("rotate", t("rotate"), () => this.setRotation(this.rotation + 90));
    el.spread = iconButton("spread", t("spread"), () => this.nextSpread());

    const tools: Tool[] = ["select", "text", "marker", "pen"];
    for (const tool of tools) el[`tool-${tool}`] = iconButton(tool, t(tool), () => this.setTool(tool), "sp-tool");
    el.color = h("input", {
      type: "color",
      class: "sp-color",
      title: t("color"),
      "aria-label": t("color"),
      value: this.colors.pen,
      oninput: (e: Event) => this.setColor((e.target as HTMLInputElement).value),
    });

    this.root.style.setProperty("--sp-marker", this.colors.marker);
    for (const x of ["text", "marker", "pen"] as Tool[]) el[`tool-${x}`].style.setProperty("--sp-tool-color", this.colors[x]);

    el.previewOff = iconButton("previewOff", t("previewOff"), () => this.togglePreviewOff(), "sp-btn-off");
    el.linkFrames = iconButton("linkFrames", t("linkFrames"), () => this.toggleLinkFrames());
    el.dark = iconButton("dark", t("dark"), () => this.toggleDark());
    el.find = iconButton("find", t("find"), () => this.toggleFind());
    el.help = iconButton("help", t("help"), () =>
      showHelp(this.root, t, f, this.opts.extraHelpKeys ?? [], f.modules ? (this.opts.licenses ?? []) : undefined),
    );
    setPressed(el.spread, false);
    setPressed(el.previewOff, false);
    setPressed(el.linkFrames, false);
    setPressed(el.dark, false);

    const show = (on: boolean, ...nodes: HTMLElement[]) => (on ? nodes : []);
    const fileGroup = [...show(f.open, el.open), ...show(f.save && f.overwrite, el.save), ...show(f.save, el.saveAs), ...show(f.print, el.print)];
    const toolGroup = f.annotate ? [...tools.map((x) => el[`tool-${x}`]), el.color] : [];
    const viewGroup = [
      ...show(f.previewOff, el.previewOff),
      ...show(f.linkFrames, el.linkFrames),
      ...show(f.dark, el.dark),
      ...show(f.find, el.find),
    ];
    const infoGroup = [...show(f.help, el.help)];

    const groups: HTMLElement[][] = [
      [...show(f.sidebar, el.sidebar)],
      fileGroup,
      [el.back, el.forward],
      [el.prevPage, el.pageInput, el.pageCount, el.nextPage],
      [el.zoomOut, el.zoomLabel, el.zoomIn, el.zoomReset, el.spread, el.rotate],
      toolGroup,
    ].filter((g) => g.length);
    const bar = h("div", { class: "sp-toolbar", role: "toolbar" });
    groups.forEach((g, i) => {
      if (i) bar.append(sep());
      bar.append(h("div", { class: "sp-group" }, ...g));
    });
    // Free space between the button groups; the reload mark turns here while busy.
    el.busy = h("div", { class: "sp-busy", role: "status", title: t("reloading"), "aria-label": t("reloading"), html: icons.reload });
    el.busy.hidden = true;
    bar.append(h("div", { class: "sp-spacer" }, el.busy));
    if (viewGroup.length) bar.append(h("div", { class: "sp-group" }, ...viewGroup));
    if (infoGroup.length) bar.append(sep(), h("div", { class: "sp-group" }, ...infoGroup));
    return bar;
  }

  private buildFindBar() {
    const t = this.t;
    const bar = h(
      "div",
      { class: "sp-findbar sp-hidden" },
      this.findInput,
      this.findStatus,
      iconButton("chevronUp", t("findPrev"), () => this.find(true, "again")),
      iconButton("chevronDown", t("findNext"), () => this.find(false, "again")),
      iconButton("close", t("close"), () => this.toggleFind(false)),
    );
    this.findInput.addEventListener("input", () => this.find(false, ""));
    this.findInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        this.find(e.shiftKey, "again");
      } else if (e.key === "Escape") {
        this.toggleFind(false);
      }
    });
    return bar;
  }

  private find(previous: boolean, type: "" | "again") {
    this.eventBus.dispatch("find", {
      source: this,
      type,
      query: this.findInput.value,
      caseSensitive: false,
      entireWord: false,
      highlightAll: true,
      findPrevious: previous,
      matchDiacritics: false,
    });
  }

  toggleFind(force?: boolean) {
    const show = force ?? this.findBar.classList.contains("sp-hidden");
    this.findBar.classList.toggle("sp-hidden", !show);
    setPressed(this.el.find, show);
    if (show) {
      this.findInput.focus();
      this.findInput.select();
    } else {
      this.eventBus.dispatch("findbarclose", { source: this });
      this.container.focus();
    }
  }

  // ---------------------------------------------------------------- actions

  zoom(steps: number, origin?: [number, number]) {
    if (!this.pdfDocument) return;
    const opts: any = { steps: Math.abs(steps) };
    if (origin) opts.origin = origin;
    if (steps > 0) this.pdfViewer.increaseScale(opts);
    else this.pdfViewer.decreaseScale(opts);
  }

  /** The smallest editable annotation under (x, y), with a few pixels of slack. */
  private pickAnnotation(x: number, y: number) {
    const slack = 4;
    let best: { el: HTMLElement; tool: Exclude<Tool, "select">; id: string; area: number } | null = null;
    for (const [sel, tool] of PICKABLE) {
      for (const el of this.container.querySelectorAll<HTMLElement>(sel)) {
        if (el.hidden || el.classList.contains("hidden")) continue;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        if (x < r.left - slack || x > r.right + slack || y < r.top - slack || y > r.bottom + slack) continue;
        const area = r.width * r.height;
        if (best && best.area <= area) continue;
        best = { el, tool, id: el.dataset.annotationId ?? el.id, area };
      }
    }
    return best;
  }

  /** Zoom menu: automatic, page width, and fixed percentages; shows the current zoom. */
  private buildZoomSelect() {
    const t = this.t;
    const sel = h("select", { class: "sp-input sp-zoomselect", title: t("zoomLevel"), "aria-label": t("zoomLevel") });
    const add = (value: string, label: string) => sel.append(h("option", { value }, label));
    add("auto", t("zoomAuto"));
    add("page-width", t("zoomPageWidth"));
    for (const p of ZOOM_PRESETS) add(String(p / 100), `${p}%`);
    // Shows a zoom that is not in the list (Ctrl+wheel, zoom buttons); not selectable itself.
    const custom = h("option", { value: "custom", hidden: true, disabled: true }, "100%");
    sel.append(custom);
    sel.addEventListener("change", () => {
      if (this.pdfDocument && sel.value !== "custom") this.pdfViewer.currentScaleValue = sel.value;
      sel.blur();
    });
    return sel;
  }

  private showZoom(scale: number, preset?: string) {
    const sel = this.el.zoomLabel as HTMLSelectElement;
    if (preset === "auto" || preset === "page-width") {
      sel.value = preset;
      return;
    }
    const pct = Math.round(scale * 100);
    if (ZOOM_PRESETS.includes(pct)) {
      sel.value = String(pct / 100);
      return;
    }
    const custom = sel.querySelector<HTMLOptionElement>('option[value="custom"]')!;
    custom.textContent = `${pct}%`;
    sel.value = "custom";
  }

  resetZoom() {
    if (this.pdfDocument) this.pdfViewer.currentScaleValue = DEFAULT_SCALE;
  }

  /** Degrees the reader has turned the pages clockwise. Only the view: printing and saving ignore it. */
  get rotation(): number {
    return this.pdfViewer.pagesRotation;
  }

  private setRotation(degrees: number) {
    const page = this.pdfViewer.currentPageNumber;
    this.pdfViewer.pagesRotation = degrees % 360;
    // The pages have new heights: go back to the one that was being read.
    if (this.pdfDocument) this.pdfViewer.currentPageNumber = page;
  }

  get spread(): Spread {
    return SPREADS[this.pdfViewer.spreadMode] ?? "single";
  }

  private setSpread(spread: Spread) {
    this.pdfViewer.spreadMode = SPREADS.indexOf(spread);
    this.el.spread.innerHTML = spread === "cover" ? icons.spreadCover : icons.spread;
    setPressed(this.el.spread, spread !== "single");
  }

  /** One page, two side by side, two with the first page alone, and round again. */
  private nextSpread() {
    if (!this.pdfDocument) return;
    const at = this.currentLocation();
    this.setSpread(SPREADS[(SPREADS.indexOf(this.spread) + 1) % SPREADS.length]);
    // Two pages are there to be seen together: leave a fixed zoom that is too large for that.
    if (this.spread !== "single" && this.container.scrollWidth > this.container.clientWidth) this.resetZoom();
    // pdf.js goes to the top of the page; stay at the same height on it.
    if (at) this.goTo({ page: at.page, top: at.top });
  }

  toggleDark(force?: boolean) {
    const on = this.root.classList.toggle("sp-dark", force);
    setPressed(this.el.dark, on);
  }

  /** Turn the link previews off, or back on. */
  togglePreviewOff(force?: boolean) {
    const off = force ?? this.el.previewOff.getAttribute("aria-pressed") !== "true";
    setPressed(this.el.previewOff, off);
    this.preview.setOff(off);
  }

  toggleLinkFrames(force?: boolean) {
    const on = this.root.classList.toggle("sp-links", force);
    setPressed(this.el.linkFrames, on);
  }

  /** `edit` names an annotation to select once the tool is on (see pickAnnotation). */
  setTool(tool: Tool, edit?: { editId?: string; mustEnterInEditMode?: boolean; editComment?: boolean }) {
    if (!this.features.annotate) return;
    this.tool = tool;
    for (const x of ["select", "text", "marker", "pen"] as Tool[]) setPressed(this.el[`tool-${x}`], x === tool);
    this.showToolColor();
    (this.el.color as HTMLInputElement).value = this.colors[tool];
    (this.el.color as HTMLInputElement).disabled = tool === "select";
    if (!this.pdfDocument) return;
    const mode = TOOL_MODE[tool];
    this.animations.setInteractive(tool === "select");
    try {
      this.pdfViewer.annotationEditorMode = { mode, ...edit };
    } catch {
      /* the viewer may not be ready yet; the mode is applied again after loading */
    }
    if (tool !== "select") this.applyColor(tool);
  }

  private setColor(value: string) {
    this.colors[this.tool] = value;
    if (this.tool === "marker") this.root.style.setProperty("--sp-marker", value);
    this.showToolColor();
    if (this.tool !== "select") this.applyColor(this.tool);
  }

  /** A bar in the drawing colour under the chosen tool's button. */
  private showToolColor() {
    for (const x of ["text", "marker", "pen"] as Tool[]) this.el[`tool-${x}`].style.setProperty("--sp-tool-color", this.colors[x]);
  }

  private applyColor(tool: Exclude<Tool, "select">) {
    const type = {
      text: AnnotationEditorParamsType.FREETEXT_COLOR,
      marker: AnnotationEditorParamsType.HIGHLIGHT_COLOR,
      pen: AnnotationEditorParamsType.INK_COLOR,
    }[tool];
    this.eventBus.dispatch("switchannotationeditorparams", { source: this, type, value: this.colors[tool] });
  }

  async pickAndOpen() {
    const src = await this.files.pick();
    if (src) await this.open(src);
  }

  /** Annotations were added or changed since the document was opened or saved. */
  hasUnsavedChanges(): boolean {
    if (!this.pdfDocument) return false;
    // Text being typed and lines being drawn count only once they are finished: finish them.
    this.editorManager?.commitOrRemove();
    for (let i = 0; i < this.pdfViewer.pagesCount; i++) {
      this.pdfViewer.getPageView(i)?.annotationEditorLayer?.annotationEditorLayer?.endDrawingSession(false);
    }
    if (!this.dirty) return false;
    // PDF.js also reports a change when an annotation tool merely takes over the annotations
    // the PDF already has. Those have nothing to save unless they were changed or deleted.
    for (const [, item] of this.pdfDocument.annotationStorage as any as Iterable<[string, any]>) {
      const untouched = item.annotationElementId && !item.deleted && item.serialize() === null;
      if (!untouched) return true;
    }
    return false;
  }

  setDirty(on: boolean) {
    this.dirty = on;
  }

  private async buildSavedBytes(): Promise<Uint8Array> {
    const doc = this.pdfDocument!;
    return doc.saveDocument();
  }

  async save(asNew: boolean) {
    if (!this.pdfDocument || !this.source || !this.features.save) return;
    try {
      this.pdfViewer.annotationEditorMode = { mode: AnnotationEditorType.NONE };
    } catch {
      /* ignore */
    }
    try {
      let bytes: Uint8Array | null = null;
      const build = async () => (bytes = await this.buildSavedBytes());
      const handle = asNew ? await this.files.saveAs(this.source, build) : await this.files.save(this.source, build);
      if (handle === null || !bytes) {
        this.setTool(this.tool);
        return;
      }
      const name = (handle as any)?.name ?? this.source.name;
      this.source = { ...this.source, handle: typeof handle === "object" ? handle : this.source.handle, name };
      await this.reload(bytes);
      this.toast(this.t("saved"));
    } catch (e) {
      console.error(e);
      this.toast(this.t("saveError"));
    }
  }

  async print() {
    if (!this.pdfDocument || !this.features.print) return;
    const doc = this.pdfDocument;
    const text = this.t("printPreparing").replace("{pages}", String(doc.numPages));
    try {
      await printDocument(doc, {
        onPage: (page) => this.toast(text.replace("{page}", String(page)), 60_000),
        onReady: () => this.hideToast(),
      });
    } finally {
      this.hideToast();
    }
  }

  toast(text: string, ms = 1800) {
    let el = this.root.querySelector<HTMLElement>(".sp-toast");
    if (!el) {
      el = h("div", { class: "sp-toast", role: "status" });
      this.root.append(el);
    }
    el.textContent = text;
    el.classList.add("sp-show");
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.hideToast(), ms);
  }

  private hideToast() {
    this.root.querySelector(".sp-toast")?.classList.remove("sp-show");
  }

  /**
   * Names written with \label in the .tex file and their printed numbers, keyed by the
   * destination name hyperref gave them (e.g. "equation.2.1" -> eq:main, "1"). Hosts that
   * can read the .aux file pass them; previews opened afterwards show them. Null or an
   * empty map clears them.
   */
  setDestLabels(labels: Record<string, DestLabel> | null) {
    const map = new Map<string, DestLabel>();
    for (const [dest, v] of Object.entries(labels ?? {})) {
      if (v && typeof v.label === "string") map.set(dest, { label: v.label, number: typeof v.number === "string" ? v.number : undefined });
    }
    this.destLabels = map;
  }

  openView(target: "tab" | "window", location: ViewLocation) {
    if (!this.source) return;
    (this.opts.openView ?? defaultOpenView)(target, this.source, location);
  }

  private skeleton: HTMLElement | null = null;

  /**
   * Page-shaped placeholders while a document is fetched and its first page drawn. Not
   * used for reloads, which keep a picture of the previous pages instead (see reload).
   */
  showLoading(on: boolean) {
    if (on) {
      if (this.skeleton || !this.el.busy.hidden) return;
      this.showEmpty(false);
      this.skeleton = h(
        "div",
        { class: "sp-skeleton", role: "status", "aria-label": this.t("loading") },
        h("div", { class: "sp-skel-page" }, h("i"), h("i"), h("i"), h("i")),
        h("div", { class: "sp-skel-page" }, h("i"), h("i"), h("i"), h("i")),
      );
      this.main.append(this.skeleton);
    } else if (this.skeleton) {
      this.skeleton.remove();
      this.skeleton = null;
      if (!this.pdfDocument) this.showEmpty(true);
    }
  }

  private showEmpty(on: boolean) {
    let el = this.main.querySelector<HTMLElement>(".sp-empty");
    if (on && !el) {
      el = h("div", { class: "sp-empty", html: icons.upload }, h("div", {}, this.t("emptyHint")));
      this.main.append(el);
    }
    el?.classList.toggle("sp-hidden", !on);
    const needDoc = ["save", "saveAs", "print", "back", "forward", "prevPage", "nextPage", "zoomIn", "zoomOut", "zoomReset", "zoomLabel", "spread", "rotate"];
    for (const k of needDoc) (this.el[k] as HTMLButtonElement).disabled = on;
  }

  // ---------------------------------------------------------------- events

  private bindEvents() {
    const bus = this.eventBus;
    bus.on("pagechanging", (e: any) => {
      (this.el.pageInput as HTMLInputElement).value = String(e.pageNumber);
      this.sidebar.setCurrentPage(e.pageNumber);
    });
    bus.on("rotationchanging", () => {
      this.sidebar.refreshThumbs();
      this.preview.turned();
    });
    bus.on("annotationlayerrendered", (e: any) => {
      fixAnnotationIcons(e.source?.div ?? this.container);
      void this.animations.pageRendered(e.source);
    });
    bus.on("scalechanging", (e: any) => {
      this.showZoom(e.scale, e.presetValue);
    });
    bus.on("updatefindmatchescount", (e: any) => this.updateFindStatus(e.matchesCount));
    bus.on("updatefindcontrolstate", (e: any) => {
      if (e.state === 1 /* NOT_FOUND */) this.findStatus.textContent = this.t("findNotFound");
      else this.updateFindStatus(e.matchesCount);
    });

    // Ctrl + wheel zoom
    this.container.addEventListener(
      "wheel",
      (e) => {
        if (!(e.ctrlKey || e.metaKey) || !this.pdfDocument) return;
        e.preventDefault();
        const steps = e.deltaY < 0 ? 1 : -1;
        this.zoom(steps, [e.clientX, e.clientY]);
      },
      { passive: false },
    );

    bus.on("updateviewarea", () => {
      clearTimeout(this.positionTimer);
      this.positionTimer = window.setTimeout(() => this.savePosition(), 300);
    });
    window.addEventListener("pagehide", () => this.savePosition());

    // pdf.js asks to edit an annotation (double-click on one, or its own toolbar).
    bus.on("annotationeditoruimanager", (e: any) => (this.editorManager = e.uiManager));
    bus.on("switchannotationeditormode", (e: any) => {
      const tool = (Object.keys(TOOL_MODE) as Tool[]).find((k) => TOOL_MODE[k] === e.mode);
      if (tool) this.setTool(tool, { editId: e.editId, mustEnterInEditMode: e.mustEnterInEditMode, editComment: e.editComment });
    });

    // Select mode: one click on a drawn stroke, highlight or text box selects it with the
    // matching tool, which brings up its toolbar (colour, comment, delete).
    let down: [number, number] | null = null;
    this.container.addEventListener("pointerdown", (e) => (down = e.button === 0 ? [e.clientX, e.clientY] : null), true);
    this.container.addEventListener(
      "click",
      (e) => {
        if (this.tool !== "select" || !down || e.ctrlKey || e.metaKey || e.shiftKey) return;
        if (Math.abs(e.clientX - down[0]) + Math.abs(e.clientY - down[1]) > 4) return;
        if (!(window.getSelection()?.isCollapsed ?? true)) return;
        const t = e.target as Element;
        if (t.closest("a, button, input, textarea, select, .sp-anim-ctl, .popup, .sp-comment-popup")) return;
        const hit = this.pickAnnotation(e.clientX, e.clientY);
        if (!hit) return;
        e.preventDefault();
        e.stopPropagation();
        this.setTool(hit.tool, { editId: hit.id });
        // An editor that pdf.js does not find by id (e.g. one not saved yet) is selected
        // the way a click in that tool would select it.
        requestAnimationFrame(() =>
          setTimeout(() => {
            if (this.container.querySelector(".selectedEditor")) return;
            const div = hit.el.id ? this.container.querySelector<HTMLElement>(`[id="${hit.el.id}"]`) : null;
            div?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0, clientX: e.clientX, clientY: e.clientY }));
            div?.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, button: 0, clientX: e.clientX, clientY: e.clientY }));
          }, 60),
        );
      },
      true,
    );

    enableAutoscroll(this.container, this.main);

    // Drag and drop
    if (this.features.open) {
      let depth = 0;
      const zone = h("div", { class: "sp-dropzone sp-hidden" }, this.t("dropHere"));
      this.main.append(zone);
      const hasFile = (e: DragEvent) => [...(e.dataTransfer?.types ?? [])].includes("Files");
      this.root.addEventListener("dragenter", (e) => {
        if (!hasFile(e)) return;
        e.preventDefault();
        depth++;
        zone.classList.remove("sp-hidden");
      });
      // Capture phase: files dropped anywhere open as a document, before pdf.js's own
      // annotation layer tries to treat them as images.
      this.root.addEventListener(
        "dragover",
        (e) => {
          if (!hasFile(e)) return;
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer!.dropEffect = "copy";
        },
        true,
      );
      this.root.addEventListener("dragleave", () => {
        if (--depth <= 0) {
          depth = 0;
          zone.classList.add("sp-hidden");
        }
      });
      this.root.addEventListener(
        "drop",
        async (e) => {
          if (!hasFile(e)) return;
          e.preventDefault();
          e.stopPropagation();
          depth = 0;
          zone.classList.add("sp-hidden");
          const src = await this.files.fromDrop(e);
          if (src) await this.open(src);
        },
        true,
      );
    }

    // Position requests (e.g. reverse search in an editor)
    if (this.opts.onPositionRequest) {
      const cb = this.opts.onPositionRequest;
      this.container.addEventListener("click", (e) => {
        if (!(e.ctrlKey || e.metaKey) || e.button !== 0) return;
        const pos = this.positionAt(e);
        if (!pos) return;
        e.preventDefault();
        e.stopPropagation();
        cb(pos);
      }, true);
      // Hosts without a browser context menu (VS Code) get a full menu of their own.
      this.container.addEventListener("contextmenu", (e) => {
        const pos = this.positionAt(e);
        e.preventDefault();
        this.showMenu(e.clientX, e.clientY, this.contextItems(pos ? () => cb(pos) : null));
      });
    }

    window.addEventListener("keydown", (e) => this.onKey(e));
    window.addEventListener("beforeunload", (e) => {
      if (this.features.save && this.hasUnsavedChanges()) {
        e.preventDefault();
        e.returnValue = "";
      }
    });
  }

  private updateFindStatus(m?: { current: number; total: number }) {
    if (!m || !this.findInput.value) {
      this.findStatus.textContent = "";
      return;
    }
    this.findStatus.textContent = m.total ? `${m.current} / ${m.total}` : this.t("findNotFound");
  }

  positionAt(e: MouseEvent): { page: number; x: number; y: number } | null {
    const pageDiv = (e.target as HTMLElement).closest<HTMLElement>(".page");
    if (!pageDiv) return null;
    const page = Number(pageDiv.dataset.pageNumber);
    const view = this.pdfViewer.getPageView(page - 1);
    if (!view?.viewport) return null;
    const r = pageDiv.getBoundingClientRect();
    const [x, y] = view.viewport.convertToPdfPoint(e.clientX - r.left, e.clientY - r.top);
    const vb = view.pdfPage.view;
    return { page, x: x - vb[0], y: vb[3] - y };
  }

  /** The viewer's own context menu: copy and find the selection, zoom, go to the source. */
  private contextItems(goToSource: (() => void) | null): MenuItem[] {
    const t = this.t;
    const text = window.getSelection()?.toString() ?? "";
    const has = !!this.pdfDocument;
    const items: MenuItem[] = [
      { label: t("copy"), key: "Ctrl+C", disabled: !text, run: () => copyText(text) },
      {
        label: t("findSelection"),
        disabled: !text.trim(),
        run: () => {
          this.toggleFind(true);
          this.findInput.value = text.trim().replace(/\s+/g, " ");
          this.find(false, "");
        },
      },
      { label: t("find"), key: "Ctrl+F", disabled: !has, run: () => this.toggleFind(true) },
      "-",
      { label: t("zoomIn"), key: "Ctrl++", disabled: !has, run: () => this.zoom(1) },
      { label: t("zoomOut"), key: "Ctrl+-", disabled: !has, run: () => this.zoom(-1) },
      { label: t("zoomReset"), key: "Ctrl+0", disabled: !has, run: () => this.resetZoom() },
    ];
    if (this.features.dark) items.push("-", { label: t("dark"), run: () => this.toggleDark() });
    if (goToSource) items.push("-", { label: t("goToSource"), key: "Ctrl+Click", run: goToSource });
    return items;
  }

  private showMenu(x: number, y: number, items: MenuItem[]) {
    const menu = h("div", { class: "sp-menu", role: "menu" });
    // Clicking the menu must not drop the text selection it acts on.
    menu.addEventListener("mousedown", (e) => e.preventDefault());
    for (const item of items) {
      if (item === "-") {
        menu.append(h("div", { class: "sp-menu-sep", role: "separator" }));
        continue;
      }
      const b = h(
        "button",
        {
          type: "button",
          role: "menuitem",
          onclick: () => {
            close();
            item.run();
          },
        },
        h("span", {}, item.label),
        item.key ? h("span", { class: "sp-menu-key" }, item.key) : null,
      ) as HTMLButtonElement;
      b.disabled = !!item.disabled;
      menu.append(b);
    }
    this.root.append(menu);
    // Keep the menu inside the window.
    const r = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(4, Math.min(x, window.innerWidth - r.width - 4))}px`;
    menu.style.top = `${Math.max(4, Math.min(y, window.innerHeight - r.height - 4))}px`;
    const close = () => {
      menu.remove();
      window.removeEventListener("mousedown", outside, true);
    };
    const outside = (ev: MouseEvent) => {
      if (!menu.contains(ev.target as Node)) close();
    };
    setTimeout(() => window.addEventListener("mousedown", outside, true));
  }

  private onKey(e: KeyboardEvent) {
    const mod = e.ctrlKey || e.metaKey;
    const target = e.target as HTMLElement;
    const typing = target.closest?.("input, textarea, [contenteditable=''], [contenteditable='true']");
    const k = e.key.toLowerCase();
    const f = this.features;

    if (mod && !e.altKey) {
      if (k === "o" && f.open) return this.handled(e, () => this.pickAndOpen());
      if (k === "s" && f.save) return this.handled(e, () => this.save(e.shiftKey || !f.overwrite));
      if (k === "p" && f.print) return this.handled(e, () => this.print());
      if (k === "f" && f.find) return this.handled(e, () => this.toggleFind(true));
      if (k === "+" || k === "=" || k === ";") return this.handled(e, () => this.zoom(1));
      if (k === "-") return this.handled(e, () => this.zoom(-1));
      if (k === "0") return this.handled(e, () => this.resetZoom());
    }
    if (e.key === "F3" && f.find) return this.handled(e, () => {
      this.toggleFind(true);
      this.find(e.shiftKey, "again");
    });
    if (e.altKey && !mod) {
      if (e.key === "ArrowLeft") return this.handled(e, () => this.history.back());
      if (e.key === "ArrowRight") return this.handled(e, () => this.history.forward());
    }
    if (typing || mod || e.altKey) return;
    if (e.key === "Escape") {
      if (!this.findBar.classList.contains("sp-hidden")) this.toggleFind(false);
      else if (this.tool !== "select") this.setTool("select");
      return;
    }
    if (!this.pdfDocument) return;
    if (e.key === "Home") return this.handled(e, () => (this.pdfViewer.currentPageNumber = 1));
    if (e.key === "End") return this.handled(e, () => (this.pdfViewer.currentPageNumber = this.pdfDocument!.numPages));
    if (e.key === "PageDown" && !this.container.contains(document.activeElement))
      return this.handled(e, () => this.pdfViewer.nextPage());
    if (e.key === "PageUp" && !this.container.contains(document.activeElement))
      return this.handled(e, () => this.pdfViewer.previousPage());
  }

  private handled(e: KeyboardEvent, fn: () => unknown) {
    e.preventDefault();
    e.stopPropagation();
    void fn();
  }
}
