// Builds the unpacked Firefox extension into build/ (load it from about:debugging while
// developing) and packs it as release/<version>/SanshoPDF-firefox-<version>.zip.
// The pages (viewer, popup) and their messages come from the Chromium edition; only the
// manifest and the background differ.
import * as esbuild from "esbuild";
import { cpSync, mkdirSync, rmSync, writeFileSync, copyFileSync, readdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildCss, licenses, resourceFiles, WORKER_PATH, ROOT } from "@sanshopdf/core/assets";
import { releasePath, zipDir, VERSION } from "@sanshopdf/core/release";

const here = dirname(fileURLToPath(import.meta.url));
const chromium = join(here, "..", "chromium-ext");
const out = join(here, "build");
// Empty build/ rather than deleting it, so that a folder held open elsewhere does not break the build.
mkdirSync(out, { recursive: true });
for (const f of readdirSync(out)) rmSync(join(out, f), { recursive: true, force: true });

cpSync(join(chromium, "static"), out, { recursive: true });
cpSync(join(here, "static"), out, { recursive: true });

await esbuild.build({
  entryPoints: {
    viewer: join(chromium, "src/viewer.ts"),
    popup: join(chromium, "src/popup.ts"),
    background: join(here, "src/background.ts"),
  },
  outdir: out,
  bundle: true,
  format: "esm",
  minify: true,
  target: "firefox145",
  legalComments: "none",
  loader: { ".svg": "dataurl" },
  define: { __SP_LICENSES__: JSON.stringify(licenses()), __SP_FIREFOX__: "true" },
  plugins: [
    {
      // Core modules this edition does without.
      name: "left-out",
      setup: (b) => b.onResolve({ filter: /^\.\/ambient$/ }, () => ({ path: join(here, "src/none.ts") })),
    },
  ],
  logLevel: "warning",
});
writeFileSync(join(out, "viewer.css"), await buildCss());

const pdfjsOut = join(out, "pdfjs");
for (const f of resourceFiles()) {
  const dest = join(pdfjsOut, f.key);
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(f.path, dest);
}
copyFileSync(WORKER_PATH, join(pdfjsOut, "pdf.worker.min.mjs"));

mkdirSync(join(out, "icons"), { recursive: true });
copyFileSync(join(ROOT, "LICENSE"), join(out, "LICENSE"));
for (const f of readdirSync(join(ROOT, "icon", "build"))) copyFileSync(join(ROOT, "icon", "build", f), join(out, "icons", f));

const manifestPath = join(out, "manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
manifest.version = VERSION;
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");

const zip = releasePath("SanshoPDF-firefox", "zip");
zipDir(out, zip);
console.log(`extension -> ${out}\n${zip}`);
