import { SanshoViewer, type LicenseEntry } from "@sanshopdf/core";

declare const __SP_LICENSES__: LicenseEntry[];

/** Files unpacked by the loader in SanshoPDF.html. */
const pack = (globalThis as any).__spPack as (name: string) => Uint8Array | null;

const workerUrl = URL.createObjectURL(new Blob([pack("worker.js") as BlobPart], { type: "text/javascript" }));
const dirs: Record<string, string> = { cMapUrl: "cmaps/", standardFontDataUrl: "standard_fonts/", wasmUrl: "wasm/" };

new SanshoViewer({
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
