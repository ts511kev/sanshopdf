// Where finished builds go: release/<version>/ at the repository root, one folder per
// version (the root package.json's "version"). Building the same version again overwrites
// its files. Each edition builds into its own build/ folder first, then copies or packs
// the finished artifact here.
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import zlib from "node:zlib";
import { ROOT } from "./assets.mjs";

export const VERSION = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version;

/** release/<version>/, created if needed. */
export function releaseDir() {
  const dir = join(ROOT, "release", VERSION);
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** release/<version>/<base>-<version>.<ext>, e.g. SanshoPDF-chromium-0.1.0.zip */
export function releasePath(base, ext) {
  return join(releaseDir(), `${base}-${VERSION}.${ext}`);
}

function listFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...listFiles(p));
    else out.push(p);
  }
  return out;
}

/**
 * Packs every file under `dir` into a zip at `file` (deflate; paths relative to `dir`).
 * Uses only Node's zlib, so no archive tool or package is needed.
 */
export function zipDir(dir, file) {
  const local = [];
  const central = [];
  let offset = 0;
  // Fixed timestamp (2026-01-01 00:00) so that the same input gives the same zip.
  const time = 0;
  const date = ((2026 - 1980) << 9) | (1 << 5) | 1;
  for (const path of listFiles(dir)) {
    const name = Buffer.from(relative(dir, path).split(sep).join("/"), "utf8");
    const data = readFileSync(path);
    const packed = zlib.deflateRawSync(data, { level: 9 });
    const crc = zlib.crc32(data);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(20, 4); // version needed
    head.writeUInt16LE(0x0800, 6); // UTF-8 names
    head.writeUInt16LE(8, 8); // deflate
    head.writeUInt16LE(time, 10);
    head.writeUInt16LE(date, 12);
    head.writeUInt32LE(crc, 14);
    head.writeUInt32LE(packed.length, 18);
    head.writeUInt32LE(data.length, 22);
    head.writeUInt16LE(name.length, 26);
    local.push(head, name, packed);

    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(20, 4); // made by
    entry.writeUInt16LE(20, 6);
    entry.writeUInt16LE(0x0800, 8);
    entry.writeUInt16LE(8, 10);
    entry.writeUInt16LE(time, 12);
    entry.writeUInt16LE(date, 14);
    entry.writeUInt32LE(crc, 16);
    entry.writeUInt32LE(packed.length, 20);
    entry.writeUInt32LE(data.length, 24);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(offset, 42);
    central.push(entry, name);
    offset += head.length + name.length + packed.length;
  }
  const centralSize = central.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(central.length / 2, 8);
  end.writeUInt16LE(central.length / 2, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  writeFileSync(file, Buffer.concat([...local, ...central, end]));
}
