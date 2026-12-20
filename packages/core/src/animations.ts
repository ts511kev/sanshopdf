// Playback of animations made with the LaTeX "animate" package.
//
// animate drives its animations with Acrobat JavaScript, which this viewer does not run.
// Instead, the animation is recognised from its form fields and scripts, each frame is
// rendered by pdf.js into a small canvas laid over the page, and playback is done here.
//
// animate has three ways of switching frames (option "method"):
//   icon   (default): hidden push buttons "<n>.<i>" hold the frames; widget "anm<n>" shows one.
//   widget          : push buttons "<n>.<i>" are shown and hidden directly.
//   ocg             : optional content groups named "<n>.<i>" are switched on and off.
// In every case a frame can be drawn by asking pdf.js to render the region with the right
// buttons visible (through a print annotation storage) or the right layers switched on.

import { pdfjsLib } from "./pdfjs";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";

type Rect = [number, number, number, number];

interface Widget {
  id: string;
  fieldName: string;
  rect: Rect;
  hidden: boolean;
  actions?: unknown;
}

interface AnimSpec {
  num: string;
  rect: Rect;
  method: "icon" | "widget" | "ocg";
  frames: number;
  fps: number;
  loop: boolean;
  palindrome: boolean;
  autoplay: boolean;
  step: boolean;
  fpsAt: Map<number, number>;
  pauseAt: Set<number>;
  /** Annotation id of every frame button (icon/widget methods). */
  frameIds: string[];
  /** Optional content group id of every frame (ocg method). */
  frameOcgs: string[];
  /** Ids of buttons that must not be drawn over a frame (anm widget, other frames). */
  coverIds: string[];
  controls: Map<string, Widget>;
}

const FLAG_HIDDEN = 2;
const MAX_CACHED_FRAMES = 400;

const num = (s: string | undefined, d: number) => {
  const v = s === undefined ? NaN : parseFloat(s);
  return Number.isFinite(v) ? v : d;
};

/** Reads the animation settings out of the script animate writes into the PDF. */
function parseScript(n: string, js: string) {
  const a = `a${n}_`;
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const A = esc(a);
  // Last frame index, from the range check in seekFrame (present for every method).
  const max =
    js.match(new RegExp(`${A}seekFrame=function\\(f\\)\\{if\\(f>(\\d+)\\|\\|f<0\\)`)) ??
    js.match(new RegExp(`for\\(var i=0;i<=(\\d+);i\\+\\+\\)\\{${A}fr\\[i\\]`));
  const fps = js.match(new RegExp(`${A}fps=([\\d.eE+-]+);`));
  const gotoNext = js.match(new RegExp(`${A}gotoNext=function\\(\\)\\{(.*?)\\};${A}`))?.[1] ?? "";
  const fpsAt = new Map<number, number>();
  for (const m of js.matchAll(new RegExp(`${A}nFpsAt\\[(\\d+)\\]=([\\d.eE+-]+)`, "g"))) fpsAt.set(+m[1], +m[2]);
  const pauseAt = new Set<number>();
  for (const m of js.matchAll(new RegExp(`${A}pauseAt\\[(\\d+)\\]=1`, "g"))) pauseAt.add(+m[1]);
  // Autoplay: after the initialisation block the script starts playing right away.
  const tail = js.slice(js.lastIndexOf(`${a}seekFrame(`));
  return {
    maxFrame: max ? +max[1] : -1,
    fps: num(fps?.[1], 1),
    loop: new RegExp(`if\\(${A}playing\\)\\{${A}seekFrame\\(0\\)`).test(gotoNext),
    palindrome: new RegExp(`${A}playLeft\\(\\)`).test(gotoNext),
    autoplay: new RegExp(`${A}play(Fwd|Bwd|Right|Left)\\(\\)`).test(tail),
    step: !js.includes(`${a}playRight=function`),
    fpsAt,
    pauseAt,
  };
}

function scriptOf(w: Widget): string {
  // pdf.js hands the scripts over as a Map of event name to script(s).
  const acts: any = w.actions;
  const get = (k: string): unknown => (acts instanceof Map ? acts.get(k) : acts?.[k]);
  return ["PageOpen", "PageVisible"]
    .map(get)
    .flat()
    .filter((x) => typeof x === "string")
    .join("\n");
}

async function findAnimations(page: PDFPageProxy, doc: PDFDocumentProxy): Promise<AnimSpec[]> {
  const annots = (await page.getAnnotations({ intent: "display" })) as any[];
  const widgets: Widget[] = annots
    .filter((a) => a.subtype === "Widget" && typeof a.fieldName === "string")
    .map((a) => ({
      id: a.id,
      fieldName: a.fieldName,
      rect: a.rect,
      hidden: !!(a.annotationFlags & FLAG_HIDDEN),
      actions: a.actions,
    }));
  const byName = new Map(widgets.map((w) => [w.fieldName, w]));
  let ocgs: { id: string; name: string }[] | null = null;
  const specs: AnimSpec[] = [];

  for (const w of widgets) {
    const m = w.fieldName.match(/^anm(\d+)$/);
    if (!m) continue;
    const n = m[1];
    const js = scriptOf(w);
    if (!js.includes(`a${n}_fr`)) continue;
    const p = parseScript(n, js);
    if (p.maxFrame < 1) continue;

    const frameIds: string[] = [];
    const frameOcgs: string[] = [];
    let method: AnimSpec["method"] = js.includes("buttonGetIcon") ? "icon" : js.includes("getOCGs") ? "ocg" : "widget";
    if (method === "ocg") {
      if (!ocgs) {
        const cfg = await doc.getOptionalContentConfig();
        ocgs = [...(cfg as any)].map(([id, g]: [string, any]) => ({ id, name: g.name ?? "" }));
      }
      for (let i = 0; i <= p.maxFrame; i++) {
        const g = ocgs.find((o) => o.name === `${n}.${i}`);
        if (!g) break;
        frameOcgs.push(g.id);
      }
      if (frameOcgs.length !== p.maxFrame + 1) continue;
    } else {
      for (let i = 0; i <= p.maxFrame; i++) {
        const f = byName.get(`${n}.${i}`);
        if (!f) break;
        frameIds.push(f.id);
      }
      if (frameIds.length !== p.maxFrame + 1) continue;
    }

    // Area of the animation: the widget, or for the widget method the union of the frames.
    let rect = w.rect;
    if (method !== "ocg") {
      for (const id of frameIds) {
        const r = widgets.find((x) => x.id === id)!.rect;
        rect = [Math.min(rect[0], r[0]), Math.min(rect[1], r[1]), Math.max(rect[2], r[2]), Math.max(rect[3], r[3])];
      }
    }
    const controls = new Map<string, Widget>();
    for (const c of widgets) {
      const cm = c.fieldName.match(new RegExp(`^${n}\\.([A-Za-z]+)$`));
      if (cm) controls.set(cm[1], c);
    }
    specs.push({
      num: n,
      rect,
      method,
      frames: p.maxFrame + 1,
      fps: p.fps,
      loop: p.loop,
      palindrome: p.palindrome,
      autoplay: p.autoplay,
      step: p.step,
      fpsAt: p.fpsAt,
      pauseAt: p.pauseAt,
      frameIds,
      frameOcgs,
      coverIds: method === "ocg" ? [] : [w.id],
      controls,
    });
  }
  return specs;
}

function toViewportRect(vp: any, r: Rect): Rect {
  const [x1, y1] = vp.convertToViewportPoint(r[0], r[1]);
  const [x2, y2] = vp.convertToViewportPoint(r[2], r[3]);
  return [x1, y1, x2, y2];
}

/** Renders a region of a page with some annotations forced visible or hidden. */
async function renderRegion(
  doc: PDFDocumentProxy,
  page: PDFPageProxy,
  rect: Rect,
  scale: number,
  show: string[],
  hide: string[],
  ocg?: { on: string; off: string[] },
): Promise<HTMLCanvasElement> {
  const vp = page.getViewport({ scale });
  const [x1, y1, x2, y2] = toViewportRect(vp, rect);
  const left = Math.floor(Math.min(x1, x2));
  const top = Math.floor(Math.min(y1, y2));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(Math.max(x1, x2)) - left);
  canvas.height = Math.max(1, Math.ceil(Math.max(y1, y2)) - top);
  // Opaque like the page canvas, so the still frame underneath does not show through.
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const Storage = (doc.annotationStorage as any).constructor;
  const storage = new Storage();
  for (const id of show) storage.setValue(id, { noPrint: false });
  for (const id of hide) storage.setValue(id, { noPrint: true });
  let optionalContentConfigPromise: Promise<any> | undefined;
  if (ocg) {
    optionalContentConfigPromise = doc.getOptionalContentConfig({ intent: "print" } as any).then((cfg: any) => {
      for (const id of ocg.off) cfg.setVisibility(id, false);
      cfg.setVisibility(ocg.on, true);
      return cfg;
    });
  }
  await page.render({
    canvas,
    viewport: vp,
    transform: [1, 0, 0, 1, -left, -top],
    intent: "print",
    annotationMode: pdfjsLib.AnnotationMode.ENABLE_STORAGE,
    printAnnotationStorage: storage.print,
    optionalContentConfigPromise,
  } as any).promise;
  return canvas;
}

/** Position of a PDF rectangle on the page, in percent of the page box. */
function placeOn(el: HTMLElement, page: PDFPageProxy, rect: Rect) {
  const vp = page.getViewport({ scale: 1 });
  const [x1, y1, x2, y2] = toViewportRect(vp, rect);
  el.style.left = `${(Math.min(x1, x2) / vp.width) * 100}%`;
  el.style.top = `${(Math.min(y1, y2) / vp.height) * 100}%`;
  el.style.width = `${(Math.abs(x2 - x1) / vp.width) * 100}%`;
  el.style.height = `${(Math.abs(y2 - y1) / vp.height) * 100}%`;
}

class Player {
  private el: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private pauseIcons: { el: HTMLCanvasElement; left: boolean }[] = [];
  private ctls: HTMLElement[] = [];
  private cache = new Map<number, HTMLCanvasElement>();
  private pending = new Map<number, Promise<HTMLCanvasElement>>();
  private scale = 0;
  private idx = 0;
  private shown = -1;
  private playing = false;
  private forward = true;
  private userPaused = false;
  private speed = 1;
  private fps: number;
  private timer = 0;
  private visible = false;
  private destroyed = false;

  constructor(
    private doc: PDFDocumentProxy,
    private page: PDFPageProxy,
    private spec: AnimSpec,
  ) {
    this.fps = spec.fps;
    this.el = document.createElement("div");
    this.el.className = "sp-anim";
    placeOn(this.el, page, spec.rect);
    this.canvas = document.createElement("canvas");
    this.el.append(this.canvas);
    this.el.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      if (this.spec.step) {
        this.seek((this.idx + 1) % this.spec.frames);
        return;
      }
      if (this.playing) this.pause(false);
      else {
        if (e.shiftKey) this.forward = !this.forward;
        if (this.idx === this.spec.frames - 1 && this.forward) this.seek(0);
        if (this.idx === 0 && !this.forward) this.seek(this.spec.frames - 1);
        this.play(this.forward);
      }
    });
    this.buildControls();
  }

  /** Transparent buttons over animate's own control bar. */
  private buildControls() {
    const act: Record<string, () => void> = {
      EndLeft: () => (this.pause(true), this.seek(0)),
      EndRight: () => (this.pause(true), this.seek(this.spec.frames - 1)),
      StepLeft: () => !this.playing && (this.userPaused = true, this.seek(this.idx - 1)),
      StepRight: () => !this.playing && (this.userPaused = true, this.seek(this.idx + 1)),
      PlayPauseLeft: () => (this.playing ? this.pause(false) : this.playFrom(false)),
      PlayPauseRight: () => (this.playing ? this.pause(false) : this.playFrom(true)),
      Minus: () => this.setSpeed(this.speed / 1.1),
      Plus: () => this.setSpeed(this.speed * 1.1),
      Reset: () => this.setSpeed(1),
    };
    for (const [name, w] of this.spec.controls) {
      const fn = act[name];
      if (!fn) continue;
      const b = document.createElement("div");
      b.className = "sp-anim-ctl";
      placeOn(b, this.page, w.rect);
      b.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        fn();
      });
      this.ctls.push(b);
      // While playing, animate swaps the play icon for a pause icon.
      if (name === "PlayPauseLeft" || name === "PlayPauseRight") {
        const left = name === "PlayPauseLeft";
        const icon = document.createElement("canvas");
        icon.className = "sp-anim-icon";
        icon.hidden = true;
        b.append(icon);
        this.pauseIcons.push({ el: icon, left });
      }
    }
  }

  attach(layer: HTMLElement, scale: number) {
    if (this.el.parentElement !== layer) {
      // pdf.js draws push buttons into their own canvases in the annotation layer, stacked
      // by z-index; the animation and its control buttons go on top of them.
      let z = 0;
      for (const c of layer.children) z = Math.max(z, Number((c as HTMLElement).style.zIndex) || 0);
      for (const e of [this.el, ...this.ctls]) e.style.zIndex = String(z + 1);
      // Control buttons lie outside the animation area, so they are placed on the page too.
      layer.append(this.el, ...this.ctls);
    }
    if (scale !== this.scale) {
      this.scale = scale;
      this.cache.clear();
      this.pending.clear();
      this.shown = -1;
      void this.draw();
      void this.drawPauseIcons();
    }
  }

  setVisible(v: boolean) {
    if (v === this.visible) return;
    this.visible = v;
    if (v) {
      if (this.spec.autoplay && !this.userPaused && !this.playing) this.play(true);
    } else {
      // Like animate's page-close action: stop and rewind unless paused by the user.
      if (this.playing) this.pause(true);
      if (!this.userPaused && this.idx !== 0) this.seek(0);
    }
  }

  setInteractive(on: boolean) {
    this.el.classList.toggle("sp-anim-off", !on);
    for (const b of this.ctls) b.classList.toggle("sp-anim-off", !on);
  }

  destroy() {
    this.destroyed = true;
    clearTimeout(this.timer);
    this.el.remove();
    for (const b of this.ctls) b.remove();
  }

  private frame(i: number): Promise<HTMLCanvasElement> {
    const c = this.cache.get(i);
    if (c) return Promise.resolve(c);
    let p = this.pending.get(i);
    if (p) return p;
    const s = this.spec;
    const scale = this.scale;
    const job =
      s.method === "ocg"
        ? renderRegion(this.doc, this.page, s.rect, scale, [], [], { on: s.frameOcgs[i], off: s.frameOcgs })
        : renderRegion(this.doc, this.page, s.rect, scale, [s.frameIds[i]], [...s.coverIds, ...s.frameIds.filter((_, j) => j !== i)]);
    p = job.then((canvas) => {
      if (scale === this.scale) {
        this.pending.delete(i);
        if (this.cache.size >= MAX_CACHED_FRAMES) this.cache.delete(this.cache.keys().next().value!);
        this.cache.set(i, canvas);
      }
      return canvas;
    });
    this.pending.set(i, p);
    return p;
  }

  private async draw() {
    const i = this.idx;
    if (i === this.shown && this.canvas.width) return;
    const scale = this.scale;
    const src = await this.frame(i);
    if (this.destroyed || scale !== this.scale || i !== this.idx) return;
    this.canvas.width = src.width;
    this.canvas.height = src.height;
    this.canvas.getContext("2d")!.drawImage(src, 0, 0);
    this.shown = i;
    // Render the next frame ahead of time.
    if (this.playing) void this.frame(this.nextIndex() ?? i).catch(() => {});
  }

  private async drawPauseIcons() {
    const scale = this.scale;
    for (const p of this.pauseIcons) {
      const side = p.left ? "Left" : "Right";
      const pause = this.spec.controls.get(`Pause${side}`);
      const play = this.spec.controls.get(`Play${side}`);
      const pp = this.spec.controls.get(`PlayPause${side}`);
      if (!pause || !pp) continue;
      const src = await renderRegion(this.doc, this.page, pp.rect, scale, [pause.id], play ? [play.id] : []);
      if (scale !== this.scale) return;
      p.el.width = src.width;
      p.el.height = src.height;
      p.el.getContext("2d")!.drawImage(src, 0, 0);
    }
  }

  private seek(i: number) {
    if (i < 0 || i >= this.spec.frames) return false;
    this.idx = i;
    void this.draw().catch(() => {});
    return true;
  }

  private nextIndex(): number | null {
    const n = this.spec.frames;
    const i = this.idx + (this.forward ? 1 : -1);
    if (i >= 0 && i < n) return i;
    if (this.spec.palindrome) return this.idx + (this.forward ? -1 : 1);
    if (this.spec.loop) return this.forward ? 0 : n - 1;
    return null;
  }

  private playFrom(forward: boolean) {
    if (forward && this.idx === this.spec.frames - 1) this.seek(0);
    if (!forward && this.idx === 0) this.seek(this.spec.frames - 1);
    this.play(forward);
  }

  private play(forward: boolean) {
    this.forward = forward;
    this.playing = true;
    this.userPaused = false;
    this.showPauseIcons(true);
    this.schedule();
  }

  private pause(stop: boolean) {
    clearTimeout(this.timer);
    this.playing = false;
    this.userPaused = !stop;
    this.showPauseIcons(false);
  }

  private setSpeed(s: number) {
    this.speed = s;
    if (this.playing) this.schedule();
  }

  private showPauseIcons(on: boolean) {
    for (const p of this.pauseIcons) p.el.hidden = !on;
  }

  private schedule() {
    clearTimeout(this.timer);
    const delay = 1000 / Math.max(this.fps, 1e-6) / this.speed;
    this.timer = window.setTimeout(() => this.tick(), delay);
  }

  private async tick() {
    if (!this.playing || this.destroyed) return;
    const next = this.nextIndex();
    if (next === null) {
      this.pause(true);
      return;
    }
    if (this.spec.palindrome && (next - this.idx > 0) !== this.forward) this.forward = !this.forward;
    // Wait for the frame so slow rendering does not skip frames.
    await this.frame(next).catch(() => null);
    if (!this.playing || this.destroyed) return;
    this.seek(next);
    const f = this.spec.fpsAt.get(next);
    if (f !== undefined) this.fps = f;
    if (this.spec.pauseAt.has(next)) {
      this.pause(false);
      return;
    }
    this.schedule();
  }
}

/** Finds and plays animate animations on the pages of a PDFViewer. */
export class AnimationManager {
  private doc: PDFDocumentProxy | null = null;
  private players = new Map<number, Player[]>();
  private scanning = new Map<number, Promise<Player[]>>();
  private observer: IntersectionObserver;
  private interactive = true;

  constructor() {
    this.observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const page = Number((e.target as HTMLElement).dataset.pageNumber);
          for (const p of this.players.get(page) ?? []) p.setVisible(e.isIntersecting);
        }
      },
      { threshold: 0.01 },
    );
  }

  setDocument(doc: PDFDocumentProxy | null) {
    for (const list of this.players.values()) for (const p of list) p.destroy();
    this.players.clear();
    this.scanning.clear();
    this.observer.disconnect();
    this.doc = doc;
  }

  /** While an annotation tool is active, clicks go to the editor instead. */
  setInteractive(on: boolean) {
    this.interactive = on;
    for (const list of this.players.values()) for (const p of list) p.setInteractive(on);
  }

  /** Call when a page view has (re)rendered; attaches the animations of that page. */
  async pageRendered(pageView: any) {
    const doc = this.doc;
    const page: PDFPageProxy | undefined = pageView?.pdfPage;
    const div: HTMLElement | undefined = pageView?.div;
    if (!doc || !page || !div) return;
    const n = page.pageNumber;
    let scan = this.scanning.get(n);
    if (!scan) {
      scan = findAnimations(page, doc)
        .then((specs) => specs.map((s) => new Player(doc, page, s)))
        .catch(() => []);
      this.scanning.set(n, scan);
    }
    const list = await scan;
    if (this.doc !== doc || !list.length) return;
    const layer = div.querySelector<HTMLElement>(".annotationLayer") ?? div;
    if (!this.players.has(n)) {
      this.players.set(n, list);
      this.observer.observe(div);
    }
    // Device pixels per PDF unit, as for the page canvas.
    const scale = (pageView.viewport?.scale ?? 1) * (window.devicePixelRatio || 1);
    for (const p of list) {
      p.attach(layer, scale);
      p.setInteractive(this.interactive);
    }
  }
}
