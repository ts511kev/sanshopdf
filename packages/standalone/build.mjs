// Builds build/SanshoPDF.html (for trying out) and release/<version>/SanshoPDF-<version>.html:
// one self-contained file (see page.mjs).
// With --demo it builds the demo web page into build/demo/ instead: the same file, opening a sample PDF.
import { mkdirSync, writeFileSync, statSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { licenses } from "@sanshopdf/core/assets";
import { releasePath } from "@sanshopdf/core/release";
import { buildPage } from "./page.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const demo = process.argv.includes("--demo");
const out = demo ? join(here, "build", "demo", "index.html") : join(here, "build", "SanshoPDF.html");

const demoHead = `
<meta name="description" content="参照先をプレビューしながら読める PDF ビューア SanshoPDF のデモ / Demo of SanshoPDF, a PDF viewer with link previews">
<meta property="og:title" content="SanshoPDF">
<meta property="og:description" content="参照先をプレビューしながら読める PDF ビューア">
<meta property="og:image" content="https://raw.githubusercontent.com/ts511kev/sanshopdf/main/docs/images/preview-light.jpg">
<style>.demo-link{position:fixed;left:12px;bottom:12px;z-index:5;padding:5px 12px;border-radius:14px;background:#14213d;color:#fff;font:13px system-ui,sans-serif;text-decoration:none;opacity:.85}.demo-link:hover{opacity:1}</style>`;
const demoLink = `\n<a class="demo-link" href="https://github.com/ts511kev/sanshopdf">SanshoPDF on GitHub</a>`;

const html = await buildPage({
  entry: join(here, "src/main.ts"),
  licenses: licenses(),
  define: { __SP_DEMO__: String(demo) },
  head: demo ? demoHead : "",
  body: demo ? demoLink : "",
});

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
if (demo) {
  copyFileSync(join(here, "demo", "demo.pdf"), join(dirname(out), "demo.pdf"));
  console.log(`demo -> ${dirname(out)}`);
} else {
  const rel = releasePath("SanshoPDF", "html");
  copyFileSync(out, rel);
  console.log(`${rel} (${(statSync(rel).size / 1024 / 1024).toFixed(2)} MB)`);
}
