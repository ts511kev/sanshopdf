// Builds the VS Code extension into build/ (and icon.png, LICENSE, THIRD_PARTY_NOTICES.md
// beside package.json, which vsce packs), then packs release/<version>/SanshoPDF-vscode-<version>.vsix.
import * as esbuild from "esbuild";
import { mkdirSync, readdirSync, rmSync, writeFileSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildCss, licenses, resourceFiles, WORKER_PATH, ROOT } from "@sanshopdf/core/assets";
import { releasePath } from "@sanshopdf/core/release";
import { spawnSync } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "build");
mkdirSync(out, { recursive: true });
for (const f of readdirSync(out)) rmSync(join(out, f), { recursive: true, force: true });

const lic = licenses();
await esbuild.build({
  entryPoints: [join(here, "src/extension.ts")],
  outfile: join(out, "extension.js"),
  bundle: true,
  format: "cjs",
  platform: "node",
  target: "node20",
  external: ["vscode"],
  minify: true,
  logLevel: "warning",
});
await esbuild.build({
  entryPoints: [join(here, "src/webview.ts")],
  outfile: join(out, "webview.js"),
  bundle: true,
  format: "esm",
  target: "chrome120",
  minify: true,
  legalComments: "none",
  loader: { ".svg": "dataurl" },
  define: { __SP_LICENSES__: JSON.stringify(lic) },
  logLevel: "warning",
});
writeFileSync(join(out, "webview.css"), await buildCss());

for (const f of resourceFiles()) {
  const dest = join(out, "pdfjs", f.key);
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(f.path, dest);
}
copyFileSync(WORKER_PATH, join(out, "pdfjs", "pdf.worker.min.mjs"));
copyFileSync(join(ROOT, "icon", "build", "icon-128.png"), join(here, "icon.png"));
copyFileSync(join(ROOT, "LICENSE"), join(here, "LICENSE"));
writeFileSync(
  join(here, "THIRD_PARTY_NOTICES.md"),
  "# Third-party notices\n\n" +
    lic.filter((m) => m.name !== "SanshoPDF").map((m) => `## ${m.name}${m.version ? ` ${m.version}` : ""} (${m.license})\n\n${m.url ?? ""}\n\n\`\`\`\n${m.text.trim()}\n\`\`\`\n`).join("\n"),
);
console.log(`vscode extension -> ${out}`);

const vsix = releasePath("SanshoPDF-vscode", "vsix");
const vsce = join(ROOT, "node_modules", "@vscode", "vsce", "vsce");
const r = spawnSync(process.execPath, [vsce, "package", "--no-dependencies", "--allow-missing-repository", "-o", vsix], {
  cwd: here,
  stdio: "inherit",
});
if (r.status !== 0) process.exit(r.status ?? 1);
