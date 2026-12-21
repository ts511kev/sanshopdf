// What the core viewer needs at run time besides its code, for edition build scripts:
// which pdf.js data files to ship, the stylesheet, and the license list.
// Editions take these from here, so what is shipped is decided in one place.
import * as esbuild from "esbuild";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const CORE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
/** Repository root (for the icon). */
export const ROOT = join(CORE, "..", "..");
export const PDFJS = dirname(require.resolve("pdfjs-dist/package.json"));
const pkgDir = (name) => dirname(require.resolve(`${name}/package.json`));

/**
 * Files from pdfjs-dist that are shipped. Excluded:
 * - Liberation fonts: licensed under GPLv2 (+font exception), i.e. copyleft.
 * - QuickJS: only used for PDF scripting, which is disabled.
 * - *_nowasm_fallback.js: JS decoders for browsers without WebAssembly (all supported ones have it).
 */
const EXCLUDE = [
  /^standard_fonts\/LiberationSans/,
  /^standard_fonts\/LICENSE_LIBERATION$/,
  /^wasm\/.*QUICKJS/i,
  /^wasm\/quickjs/,
  /^wasm\/.*_nowasm_fallback\.js$/,
];

export function resourceFiles() {
  const out = [];
  for (const dir of ["cmaps", "standard_fonts", "wasm", "iccs"]) {
    for (const name of readdirSync(join(PDFJS, dir))) {
      const key = `${dir}/${name}`;
      if (/^LICENSE/.test(name)) continue;
      if (EXCLUDE.some((r) => r.test(key))) continue;
      out.push({ key, path: join(PDFJS, dir, name) });
    }
  }
  return out;
}

export const WORKER_PATH = join(PDFJS, "build", "pdf.worker.min.mjs");

export async function buildCss() {
  const r = await esbuild.build({
    entryPoints: [join(CORE, "src/styles.css")],
    bundle: true,
    minify: true,
    write: false,
    loader: { ".svg": "dataurl", ".gif": "dataurl", ".png": "dataurl" },
    logLevel: "warning",
  });
  return r.outputFiles[0].text;
}

const read = (p) => readFileSync(p, "utf8");
const pkg = (name) => JSON.parse(read(join(pkgDir(name), "package.json")));

/** License entries for the "modules" dialog. */
export function licenses() {
  const pdfjs = pkg("pdfjs-dist");
  const wasm = (f) => read(join(PDFJS, "wasm", f));
  const entries = [
    { name: "SanshoPDF", version: JSON.parse(read(join(CORE, "package.json"))).version, license: "MIT", text: read(join(ROOT, "LICENSE")) },
    { name: "PDF.js", version: pdfjs.version, license: "Apache-2.0", url: "https://mozilla.github.io/pdf.js/", text: read(join(PDFJS, "LICENSE")) },
    { name: "Adobe CMaps (PDF.js)", license: "BSD-3-Clause", url: "https://github.com/adobe-type-tools/cmap-resources", text: read(join(PDFJS, "cmaps", "LICENSE")) },
    { name: "Foxit standard fonts (PDF.js)", license: "BSD-3-Clause", url: "https://pdfium.googlesource.com/pdfium/", text: read(join(PDFJS, "standard_fonts", "LICENSE_FOXIT")) },
    { name: "OpenJPEG (PDF.js)", license: "BSD-2-Clause", url: "https://github.com/uclouvain/openjpeg", text: wasm("LICENSE_OPENJPEG") + "\n\n" + wasm("LICENSE_PDFJS_OPENJPEG") },
    { name: "JBIG2 decoder from PDFium (PDF.js)", license: "BSD-3-Clause, Apache-2.0", url: "https://pdfium.googlesource.com/pdfium/", text: wasm("LICENSE_JBIG2") + "\n\n" + wasm("LICENSE_PDFJS_JBIG2") },
    { name: "qcms (PDF.js)", license: "MIT", url: "https://github.com/FirefoxGraphics/qcms", text: wasm("LICENSE_QCMS") + "\n\n" + wasm("LICENSE_PDFJS_QCMS") },
    { name: "CGATS001Compat ICC profile (PDF.js)", license: "CC0-1.0", text: read(join(PDFJS, "iccs", "LICENSE")) },
  ];
  return entries;
}
