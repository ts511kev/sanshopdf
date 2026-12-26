import { SanshoViewer, type LicenseEntry } from "@sanshopdf/core";
import { firefoxFiles } from "./firefox-files";
import { ext, getMode, IS_FIREFOX, pathFromViewerUrl, viewerUrl } from "./shared";

declare const __SP_LICENSES__: LicenseEntry[];

const res = (p: string) => ext.runtime.getURL(`pdfjs/${p}`);

const path = pathFromViewerUrl(location.href);

const viewer = new SanshoViewer({
  container: document.getElementById("app")!,
  resources: {
    workerSrc: res("pdf.worker.min.mjs"),
    cMapUrl: res("cmaps/"),
    standardFontDataUrl: res("standard_fonts/"),
    wasmUrl: res("wasm/"),
    iccUrl: res("iccs/"),
  },
  licenses: __SP_LICENSES__,
  files: IS_FIREFOX ? firefoxFiles : undefined,
  extraHelpKeys: ["helpFileUrl"],
  // A PDF with an address is loaded from it below; otherwise reopen the one from before a reload.
  // "#new" asks for a blank viewer (the popup's open-blank menu).
  restoreOnStart: !path && location.hash !== "#new",
  onDocumentChanged(source) {
    if (SanshoViewer.isChildView()) return;
    // Keep the address in step with what is shown, so that reloading shows it again.
    const url = source?.url ? `${viewerUrl()}?path=${encodeURIComponent(source.url)}` : viewerUrl();
    if (url !== location.href) history.replaceState(history.state, "", url);
  },
});

function readLocal(url: string): Promise<ArrayBuffer> {
  // fetch() does not support file: URLs; XHR does for extension pages with file access.
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("GET", url);
    xhr.responseType = "arraybuffer";
    xhr.onload = () => (xhr.response ? resolve(xhr.response) : reject(new Error("empty")));
    xhr.onerror = () => reject(new Error("xhr failed"));
    xhr.send();
  });
}

function nameFrom(url: string) {
  try {
    const last = new URL(url).pathname.split("/").filter(Boolean).pop() || "document.pdf";
    const name = decodeURIComponent(last);
    return /\.pdf$/i.test(name) ? name : `${name}.pdf`;
  } catch {
    return "document.pdf";
  }
}

async function load(url: string) {
  document.title = nameFrom(url);
  viewer.showLoading(true);
  try {
    let data: ArrayBuffer;
    if (url.startsWith("file:")) {
      // Firefox never lets extensions read local files.
      if (IS_FIREFOX) {
        viewer.showLoading(false);
        viewer.toast(ext.i18n.getMessage("fileFirefox"), 15000);
        return;
      }
      if (ext.extension?.isAllowedFileSchemeAccess && !(await ext.extension.isAllowedFileSchemeAccess())) {
        viewer.showLoading(false);
        viewer.toast(ext.i18n.getMessage("fileAccessOff"), 15000);
        return;
      }
      data = await readLocal(url);
    } else {
      const r = await fetch(url, { credentials: "include" });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      data = await r.arrayBuffer();
    }
    await viewer.open({ data: new Uint8Array(data), name: nameFrom(url), url });
  } catch (e) {
    console.error(e);
    viewer.showLoading(false);
    viewer.toast(viewer.t("loadError"), 5000);
  }
}

/**
 * The browser's own viewer was chosen while this tab showed SanshoPDF: a reload (the
 * browser's button) hands the PDF back to the browser instead of showing it here again.
 */
async function start(url: string) {
  if ((await getMode()) === "default") {
    if (url.startsWith("file:")) {
      // Extension pages cannot navigate to file: themselves; the tabs API can (not in Firefox,
      // where local PDFs are never shown here in the first place).
      const tab = await ext.tabs.getCurrent();
      if (tab?.id != null) return void ext.tabs.update(tab.id, { url });
    } else {
      return location.replace(url);
    }
  }
  await load(url);
}

if (path && !SanshoViewer.isChildView()) void start(path);
