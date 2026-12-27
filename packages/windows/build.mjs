// Builds build/dist/SanshoPDF.exe on Windows and packs it as
// release/<version>/SanshoPDF-windows-<version>.zip: src/Program.cs with the viewer page (made as for the
// single HTML file) and the WebView2 SDK's DLLs embedded, so that it is one file.
// Uses the C# compiler that is part of Windows; the SDK is downloaded once from nuget.org
// and checked against the hash below.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import { licenses, ROOT } from "@sanshopdf/core/assets";
import { releasePath, VERSION, zipDir } from "@sanshopdf/core/release";
import { buildPage } from "../standalone/page.mjs";

const SDK = {
  version: "1.0.4443.33",
  sha256: "a570cb0767db31c525040c4f889aa32cedbd71ff92d5fc2e0e98b85f9530d44b",
};
const DLLS = {
  "Microsoft.Web.WebView2.Core.dll": "lib/net462/Microsoft.Web.WebView2.Core.dll",
  "Microsoft.Web.WebView2.WinForms.dll": "lib/net462/Microsoft.Web.WebView2.WinForms.dll",
  "WebView2Loader.dll": "runtimes/win-x64/native/WebView2Loader.dll",
};

const here = dirname(fileURLToPath(import.meta.url));
const build = join(here, "build");
const csc = join(process.env.WINDIR ?? "", "Microsoft.NET", "Framework64", "v4.0.30319", "csc.exe");

if (process.platform !== "win32" || !existsSync(csc)) {
  console.log("SanshoPDF.exe: skipped (it is built on 64-bit Windows only)");
  process.exit(0);
}
const dist = join(build, "dist");
mkdirSync(dist, { recursive: true });

async function sdk() {
  const file = join(build, `webview2-${SDK.version}.nupkg`);
  if (!existsSync(file)) {
    const id = "microsoft.web.webview2";
    const r = await fetch(`https://api.nuget.org/v3-flatcontainer/${id}/${SDK.version}/${id}.${SDK.version}.nupkg`);
    if (!r.ok) throw new Error(`WebView2 SDK: HTTP ${r.status}`);
    writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  }
  const data = readFileSync(file);
  const hash = createHash("sha256").update(data).digest("hex");
  if (hash !== SDK.sha256) throw new Error(`WebView2 SDK: unexpected contents (${hash}) in ${file}`);
  return data;
}

/** One file from a zip archive (a .nupkg is one). */
function unzip(zip, name) {
  let at = zip.readUInt32LE(zip.lastIndexOf(Buffer.from("PK\x05\x06", "latin1")) + 16);
  while (zip.readUInt32LE(at) === 0x02014b50) {
    const [n, extra, comment] = [28, 30, 32].map((o) => zip.readUInt16LE(at + o));
    if (zip.toString("utf8", at + 46, at + 46 + n) === name) {
      const local = zip.readUInt32LE(at + 42);
      const from = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
      const data = zip.subarray(from, from + zip.readUInt32LE(at + 20));
      return zip.readUInt16LE(at + 10) === 0 ? data : zlib.inflateRawSync(data);
    }
    at += 46 + n + extra + comment;
  }
  throw new Error(`WebView2 SDK: no ${name}`);
}

const nupkg = await sdk();
for (const [name, path] of Object.entries(DLLS)) writeFileSync(join(build, name), unzip(nupkg, path));

const html = await buildPage({
  entry: join(here, "src", "main.ts"),
  licenses: [
    ...licenses(),
    {
      name: "Microsoft Edge WebView2 SDK",
      version: SDK.version,
      license: "BSD-3-Clause",
      url: "https://developer.microsoft.com/microsoft-edge/webview2/",
      text: unzip(nupkg, "LICENSE.txt").toString("utf8"),
    },
  ],
});
writeFileSync(join(build, "page.html"), html);

// What Explorer shows in the file's properties.
writeFileSync(
  join(build, "Info.cs"),
  `using System.Reflection;
[assembly: AssemblyTitle("SanshoPDF")]
[assembly: AssemblyProduct("SanshoPDF")]
[assembly: AssemblyDescription("PDF viewer with link previews")]
[assembly: AssemblyCopyright("Copyright (c) 2026 ts511kev")]
[assembly: AssemblyVersion("${VERSION}.0")]
[assembly: AssemblyFileVersion("${VERSION}.0")]
[assembly: AssemblyInformationalVersion("${VERSION}")]
`,
);

const exe = join(dist, "SanshoPDF.exe");
const icon = join(ROOT, "icon", "build", "icon.ico");
const embed = [[join(build, "page.html"), "page.html"], [icon, "icon.ico"], ...Object.keys(DLLS).map((n) => [join(build, n), n])];
const r = spawnSync(
  csc,
  [
    "/nologo",
    "/target:winexe",
    "/platform:x64",
    "/optimize+",
    "/warn:4",
    "/codepage:65001",
    `/out:${exe}`,
    `/win32icon:${icon}`,
    `/win32manifest:${join(here, "src", "app.manifest")}`,
    "/r:System.dll,System.Core.dll,System.Drawing.dll,System.Windows.Forms.dll",
    `/r:${join(build, "Microsoft.Web.WebView2.Core.dll")}`,
    `/r:${join(build, "Microsoft.Web.WebView2.WinForms.dll")}`,
    ...embed.map(([file, name]) => `/resource:${file},${name}`),
    join(here, "src", "Program.cs"),
    join(build, "Info.cs"),
  ],
  { stdio: "inherit" },
);
if (r.status !== 0) throw new Error(`csc failed (${r.error?.message ?? `exit code ${r.status}`})`);
// A zip, so that the program always has the same name: "Open with" settings go by it.
const zip = releasePath("SanshoPDF-windows", "zip");
zipDir(dist, zip);
console.log(`${zip} (${(statSync(zip).size / 1024 / 1024).toFixed(2)} MB)`);
