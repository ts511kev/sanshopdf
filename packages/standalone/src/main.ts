import { SanshoViewer, type LicenseEntry } from "@sanshopdf/core";

declare const __SP_LICENSES__: LicenseEntry[];
/** True in the demo page (build.mjs --demo). */
declare const __SP_DEMO__: boolean;

/** Files unpacked by the loader in SanshoPDF.html. */
const pack = (globalThis as any).__spPack as (name: string) => Uint8Array | null;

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
});

/** Shows the sample, unless a reload or another view brings its own document. */
async function openSample() {
  if (SanshoViewer.isChildView() || sessionStorage.getItem("sp-session-id")) return;
  const r = await fetch("demo.pdf");
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  await viewer.open({ data: new Uint8Array(await r.arrayBuffer()), name: "demo.pdf" });
  viewer.toast(
    navigator.language.startsWith("ja")
      ? "本文中の青いリンク（2.1 や 1 など）にマウスを乗せてみてください。自分のPDFもドラッグで開けます（送信はされません）。"
      : "Hover over a blue link in the text, such as 2.1 or 1. You can also drop your own PDF here; it is not uploaded.",
    12000,
  );
}
if (__SP_DEMO__) void openSample().catch((e) => console.error(e));
