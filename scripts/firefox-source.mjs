// Packs release/<version>/SanshoPDF-firefox-source-<version>.zip: the source that builds the
// Firefox edition, for the review on addons.mozilla.org. Run it after the icons are built.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "../packages/core/assets.mjs";
import { releasePath, zipDir } from "../packages/core/release.mjs";

const tracked = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: ROOT, encoding: "utf8" }).split("\0").filter(Boolean);
const wanted = tracked.filter(
  (f) =>
    ["LICENSE", "package.json", "package-lock.json", "tsconfig.base.json", "tsconfig.json", "scripts/icon.mjs"].includes(f) ||
    /^(icon|packages\/(core|chromium-ext|firefox-ext))\//.test(f) ||
    /^packages\/[^/]+\/package\.json$/.test(f),
);
const icons = readdirSync(join(ROOT, "icon", "build")).map((f) => `icon/build/${f}`);
// Modules the Firefox build replaces are not part of its source.
const replaced = [...readFileSync(join(ROOT, "packages/firefox-ext/build.mjs"), "utf8").matchAll(/filter: \/\^\\\.\\\/(\w+)\$\//g)].map((m) => `packages/core/src/${m[1]}.ts`);
for (const f of replaced) if (!existsSync(join(ROOT, f))) throw new Error(`${f} not found`);

const dir = mkdtempSync(join(tmpdir(), "sansho-source-"));
try {
  for (const f of [...wanted, ...icons]) {
    if (!replaced.includes(f)) cpSync(join(ROOT, f), join(dir, f));
  }
  cpSync(join(ROOT, "packages/firefox-ext/SOURCE.md"), join(dir, "README.md"));
  const zip = releasePath("SanshoPDF-firefox-source", "zip");
  zipDir(dir, zip);
  console.log(zip);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
