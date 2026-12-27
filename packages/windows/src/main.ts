// The page inside SanshoPDF.exe. The program (Program.cs) passes the PDF as a file handle
// that may be read and written, so opening and saving work as in the browser editions.
import { SanshoViewer, type LicenseEntry } from "@sanshopdf/core";

declare const __SP_LICENSES__: LicenseEntry[];

/** Files unpacked by the loader in the page. */
const pack = (globalThis as any).__spPack as (name: string) => Uint8Array | null;
/** Messages to and from the program. */
const host = (globalThis as any).chrome.webview;

const workerUrl = URL.createObjectURL(new Blob([pack("worker.js") as BlobPart], { type: "text/javascript" }));
const dirs: Record<string, string> = { cMapUrl: "cmaps/", standardFontDataUrl: "standard_fonts/", wasmUrl: "wasm/" };

const viewer = new SanshoViewer({
  container: document.getElementById("app")!,
  resources: {
    workerSrc: workerUrl,
    async readResource(kind, filename) {
      const data = pack(dirs[kind] + filename);
      if (!data) throw new Error(`missing resource ${filename}`);
      return data.slice();
    },
  },
  licenses: __SP_LICENSES__,
  // The program has windows but no tabs.
  features: { previewNewTab: false },
});

/** Asked by the program before it closes the window. */
(globalThis as any).__spUnsaved = () => viewer.hasUnsavedChanges();

host.addEventListener("message", async (e: any) => {
  if (e.data?.type !== "open") return;
  const handle = e.additionalObjects?.[0];
  viewer.showLoading(true);
  try {
    const file: File = await handle.getFile();
    await viewer.open({ data: new Uint8Array(await file.arrayBuffer()), name: file.name, handle });
  } catch (err) {
    console.error(err);
    viewer.showLoading(false);
    viewer.toast(viewer.t("loadError"), 5000);
  }
});

// Not after a reload (the viewer reopens its document itself) or in a view of another window.
if (!SanshoViewer.isChildView() && !sessionStorage.getItem("sp-session-id")) host.postMessage("ready");
