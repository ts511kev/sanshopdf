import { SanshoViewer, type LicenseEntry, type ViewLocation } from "@sanshopdf/core";

declare const __SP_LICENSES__: LicenseEntry[];
declare function acquireVsCodeApi(): { postMessage(msg: unknown): void };

const vscode = acquireVsCodeApi();
const app = document.getElementById("app")!;
const config = JSON.parse(app.dataset.config || "{}") as { locale?: string; base: string };

const fetchBytes = async (url: string) => new Uint8Array(await (await fetch(url)).arrayBuffer());
const dirs: Record<string, string> = { cMapUrl: "cmaps/", standardFontDataUrl: "standard_fonts/", wasmUrl: "wasm/" };

// Webview resources live on another origin, so the worker is started from a blob URL and
// pdf.js reads its data files through the main thread.
const workerSource = await (await fetch(`${config.base}pdf.worker.min.mjs`)).text();
const workerUrl = URL.createObjectURL(new Blob([workerSource], { type: "text/javascript" }));

const viewer = new SanshoViewer({
  container: app,
  locale: config.locale,
  // VS Code reopens the document itself when the panel is restored.
  session: false,
  resources: {
    workerSrc: workerUrl,
    readResource: (kind, filename) => fetchBytes(`${config.base}${dirs[kind]}${filename}`),
  },
  features: {
    open: false,
    save: false,
    print: false,
    annotate: false,
    previewNewWindow: false,
  },
  licenses: __SP_LICENSES__,
  extraHelpKeys: ["helpSyncTex"],
  openView: (_target, _source, location: ViewLocation) => vscode.postMessage({ type: "openView", location }),
  onPositionRequest: (pos) => vscode.postMessage({ type: "position", ...pos }),
});

window.addEventListener("message", async (e) => {
  const m = e.data;
  switch (m?.type) {
    case "load":
      await viewer.open({ data: m.data, name: m.name }, m.location);
      break;
    case "busy":
      viewer.setBusy(true);
      break;
    case "reload":
      // Keeps showing the current pages until the new ones are drawn.
      await viewer.reload(m.data);
      break;
    case "forward":
      viewer.showPosition(m.page, m.x, m.y);
      break;
  }
});

vscode.postMessage({ type: "ready" });
