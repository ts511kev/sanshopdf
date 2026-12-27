// Makes the viewer into one self-contained HTML page. The viewer code, pdf.js worker,
// CMaps, standard fonts and decoders are packed into one gzip archive embedded as Base64;
// a small loader unpacks it with the browser's DecompressionStream and starts the viewer.
import * as esbuild from "esbuild";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import zlib from "node:zlib";
import { buildCss, resourceFiles, WORKER_PATH, ROOT } from "@sanshopdf/core/assets";

/**
 * `entry` is the page's script, `licenses` the entries of its "modules" dialog, `define`
 * further build-time constants, `head` and `body` extra HTML.
 */
export async function buildPage({ entry, licenses, define = {}, head = "", body = "" }) {
  const js = await esbuild.build({
    entryPoints: [entry],
    bundle: true,
    format: "esm",
    minify: true,
    target: "es2022",
    write: false,
    legalComments: "none",
    loader: { ".svg": "dataurl" },
    define: { __SP_LICENSES__: JSON.stringify(licenses), ...define },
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
  const size = Buffer.alloc(4);
  size.writeUInt32LE(indexBuf.length);
  const pack = zlib.gzipSync(Buffer.concat([size, indexBuf, ...files.map(([, d]) => d)]), { level: 9 });

  const loader = `
const t=document.getElementById("sp-pack");const s=t.textContent.trim();t.remove();
let b;if(Uint8Array.fromBase64)b=Uint8Array.fromBase64(s);else{const x=atob(s);b=new Uint8Array(x.length);for(let i=0;i<x.length;i++)b[i]=x.charCodeAt(i)}
const raw=new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
const n=new DataView(raw.buffer).getUint32(0,true);const idx=JSON.parse(new TextDecoder().decode(raw.subarray(4,4+n)));
globalThis.__spPack=k=>{const e=idx[k];return e?raw.subarray(4+n+e[0],4+n+e[0]+e[1]):null};
await import(URL.createObjectURL(new Blob([globalThis.__spPack("main.js")],{type:"text/javascript"})));
`.trim();

  const icon = readFileSync(join(ROOT, "icon", "icon.svg")).toString("base64");

  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SanshoPDF</title>
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${icon}">
<style>html,body{margin:0;height:100%;overflow:hidden}#app{height:100%}${css}</style>${head}
</head>
<body>
<div id="app"></div>${body}
<script type="application/octet-stream" id="sp-pack">${pack.toString("base64")}</script>
<script type="module">${loader}</script>
</body>
</html>
`;
}
