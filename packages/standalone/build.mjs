// Builds build/SanshoPDF.html (for trying out) and release/<version>/SanshoPDF-<version>.html:
// one self-contained file. The viewer code, pdf.js worker,
// CMaps, standard fonts and decoders are packed into one gzip archive embedded as Base64;
// a small loader unpacks it with the browser's DecompressionStream and starts the viewer.
// With --demo it builds the demo web page into build/demo/ instead: the same file, opening a sample PDF.
import * as esbuild from "esbuild";
import { readFileSync, mkdirSync, writeFileSync, statSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import { buildCss, licenses, resourceFiles, WORKER_PATH, ROOT } from "@sanshopdf/core/assets";
import { releasePath } from "@sanshopdf/core/release";

const here = dirname(fileURLToPath(import.meta.url));
const demo = process.argv.includes("--demo");
const out = demo ? join(here, "build", "demo", "index.html") : join(here, "build", "SanshoPDF.html");

const js = await esbuild.build({
  entryPoints: [join(here, "src/main.ts")],
  bundle: true,
  format: "esm",
  minify: true,
  target: "es2022",
  write: false,
  legalComments: "none",
  loader: { ".svg": "dataurl" },
  define: { __SP_LICENSES__: JSON.stringify(licenses()), __SP_DEMO__: String(demo) },
  logLevel: "warning",
});
const css = await buildCss();

// Archive layout: [u32 little-endian index length][index JSON {name: [offset, length]}][data...]
const files = [
  ["main.js", Buffer.from(js.outputFiles[0].contents)],
  ["worker.js", readFileSync(WORKER_PATH)],
  ...resourceFiles().map((f) => [f.key, readFileSync(f.path)]),
];
const index = {};
let offset = 0;
for (const [name, data] of files) {
  index[name] = [offset, data.length];
  offset += data.length;
}
const indexBuf = Buffer.from(JSON.stringify(index));
const head = Buffer.alloc(4);
head.writeUInt32LE(indexBuf.length);
const pack = zlib.gzipSync(Buffer.concat([head, indexBuf, ...files.map(([, d]) => d)]), { level: 9 });

const loader = `
const t=document.getElementById("sp-pack");const s=t.textContent.trim();t.remove();
let b;if(Uint8Array.fromBase64)b=Uint8Array.fromBase64(s);else{const x=atob(s);b=new Uint8Array(x.length);for(let i=0;i<x.length;i++)b[i]=x.charCodeAt(i)}
const raw=new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
const n=new DataView(raw.buffer).getUint32(0,true);const idx=JSON.parse(new TextDecoder().decode(raw.subarray(4,4+n)));
globalThis.__spPack=k=>{const e=idx[k];return e?raw.subarray(4+n+e[0],4+n+e[0]+e[1]):null};
await import(URL.createObjectURL(new Blob([globalThis.__spPack("main.js")],{type:"text/javascript"})));
`.trim();

const icon = readFileSync(join(ROOT, "icon", "icon.svg")).toString("base64");

const demoHead = `
<meta name="description" content="参照先をプレビューしながら読める PDF ビューア SanshoPDF のデモ / Demo of SanshoPDF, a PDF viewer with link previews">
<meta property="og:title" content="SanshoPDF">
<meta property="og:description" content="参照先をプレビューしながら読める PDF ビューア">
<meta property="og:image" content="https://raw.githubusercontent.com/ts511kev/sanshopdf/main/docs/images/preview-light.jpg">
<style>.demo-link{position:fixed;left:12px;bottom:12px;z-index:5;padding:5px 12px;border-radius:14px;background:#14213d;color:#fff;font:13px system-ui,sans-serif;text-decoration:none;opacity:.85}.demo-link:hover{opacity:1}</style>`;
const demoLink = `\n<a class="demo-link" href="https://github.com/ts511kev/sanshopdf">SanshoPDF on GitHub</a>`;

const html = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SanshoPDF</title>
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${icon}">
<style>html,body{margin:0;height:100%;overflow:hidden}#app{height:100%}${css}</style>${demo ? demoHead : ""}
</head>
<body>
<div id="app"></div>${demo ? demoLink : ""}
<script type="application/octet-stream" id="sp-pack">${pack.toString("base64")}</script>
<script type="module">${loader}</script>
</body>
</html>
`;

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
