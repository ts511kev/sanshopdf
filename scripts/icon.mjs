// Tool icon. icon/icon.svg is the original; edit it with any text or vector editor.
// icon/icon-small.svg is a simplified drawing used for the 16 px size, where fine detail blurs.
//   node scripts/icon.mjs -> icon/build/icon-{16,32,48,128}.png and icon-{size}-gray.png
//                        and icon.ico (the Windows program)
// The gray set marks the extension as inactive (browser's own viewer selected).
import { readFileSync, writeFileSync, mkdirSync, existsSync, mkdtempSync, rmSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import zlib from "node:zlib";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "icon", "icon.svg");
const SRC_SMALL = join(ROOT, "icon", "icon-small.svg");
const SMALL_MAX = 16;
const OUT = join(ROOT, "icon", "build");
const SIZES = [16, 32, 48, 128];

// ---------------------------------------------------------------- PNG I/O

const CRC_TABLE = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf) {
  let c = -1;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

export function encodePng(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

export function decodePng(buf) {
  let pos = 8;
  let w, h, depth, type, interlace;
  let palette = null;
  let trns = null;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const t = buf.toString("ascii", pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    pos += 12 + len;
    if (t === "IHDR") {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      depth = data[8];
      type = data[9];
      interlace = data[12];
    } else if (t === "PLTE") palette = data;
    else if (t === "tRNS") trns = data;
    else if (t === "IDAT") idat.push(data);
    else if (t === "IEND") break;
  }
  if (depth !== 8 || interlace) throw new Error("expected an 8-bit, non-interlaced PNG");
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * ch;
  const px = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? px[y * stride + x - ch] : 0;
      const b = y ? px[(y - 1) * stride + x] : 0;
      const c = x >= ch && y ? px[(y - 1) * stride + x - ch] : 0;
      let v = line[x];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      px[y * stride + x] = v & 255;
    }
  }
  const rgba = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    let r, g, b, al = 255;
    if (type === 0) r = g = b = px[i];
    else if (type === 4) (r = g = b = px[i * 2]), (al = px[i * 2 + 1]);
    else if (type === 2) (r = px[i * 3]), (g = px[i * 3 + 1]), (b = px[i * 3 + 2]);
    else if (type === 6) (r = px[i * 4]), (g = px[i * 4 + 1]), (b = px[i * 4 + 2]), (al = px[i * 4 + 3]);
    else {
      const k = px[i];
      (r = palette[k * 3]), (g = palette[k * 3 + 1]), (b = palette[k * 3 + 2]);
      if (trns && k < trns.length) al = trns[k];
    }
    rgba.set([r, g, b, al], i * 4);
  }
  return { w, h, rgba };
}

// ---------------------------------------------------------------- resize

function resize({ w, h, rgba }, size) {
  // Area-average downsampling with premultiplied alpha.
  const out = Buffer.alloc(size * size * 4);
  const sx = w / size;
  const sy = h / size;
  for (let oy = 0; oy < size; oy++) {
    for (let ox = 0; ox < size; ox++) {
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      const x0 = ox * sx, x1 = (ox + 1) * sx, y0 = oy * sy, y1 = (oy + 1) * sy;
      for (let y = Math.floor(y0); y < Math.ceil(y1); y++) {
        const wy = Math.min(y + 1, y1) - Math.max(y, y0);
        for (let x = Math.floor(x0); x < Math.ceil(x1); x++) {
          const wx = Math.min(x + 1, x1) - Math.max(x, x0);
          const wgt = wx * wy;
          const i = (y * w + x) * 4;
          const al = rgba[i + 3] / 255;
          r += rgba[i] * al * wgt;
          g += rgba[i + 1] * al * wgt;
          b += rgba[i + 2] * al * wgt;
          a += al * wgt;
          n += wgt;
        }
      }
      const o = (oy * size + ox) * 4;
      out[o] = a ? Math.round(r / a) : 0;
      out[o + 1] = a ? Math.round(g / a) : 0;
      out[o + 2] = a ? Math.round(b / a) : 0;
      out[o + 3] = Math.round((a / n) * 255);
    }
  }
  return out;
}

// ---------------------------------------------------------------- SVG rendering

// SVG is rasterized by an installed Chrome/Edge in headless mode, so no image library is needed.
function findBrowsers() {
  const env = process.env.SANSHO_BROWSER;
  const candidates = [
    env,
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    join(process.env.LOCALAPPDATA || "", "Google/Chrome/Application/chrome.exe"),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/microsoft-edge",
  ].filter(Boolean);
  const found = candidates.filter((p) => existsSync(p));
  if (!found.length) throw new Error("Chrome or Edge is needed to render icon/icon.svg (or set SANSHO_BROWSER).");
  return found;
}

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/**
 * Wait until `file` is a complete PNG. Edge's launcher may exit at once and leave the
 * work to another process, so the screenshot can appear after the command has returned.
 */
function waitForPng(file, timeout) {
  for (const end = Date.now() + timeout; ; sleep(50)) {
    if (existsSync(file)) {
      try {
        if (readFileSync(file).subarray(-8, -4).toString("ascii") === "IEND") return true;
      } catch {
        // Still being written.
      }
    }
    if (Date.now() > end) return false;
  }
}

const R = 256; // render size; smaller sizes are downsampled from this

/** Renders the SVG in color and in grayscale. */
function renderSvg(svgText) {
  const dir = mkdtempSync(join(tmpdir(), "sansho-icon-"));
  try {
    const url = `data:image/svg+xml;base64,${Buffer.from(svgText).toString("base64")}`;
    const img = (x, extra) =>
      `<img src="${url}" style="position:absolute;left:${x}px;top:0;width:${R}px;height:${R}px;${extra}">`;
    const html = join(dir, "icon.html");
    writeFileSync(
      html,
      `<!DOCTYPE html><html><body style="margin:0;background:transparent">${img(0, "")}${img(R + 32, "filter:grayscale(1)")}</body></html>`,
    );
    let shot = null;
    const failures = [];
    for (const [n, browser] of findBrowsers().entries()) {
      const file = join(dir, `shot-${n}.png`);
      const r = spawnSync(
        browser,
        [
          "--headless=new",
          "--disable-gpu",
          "--hide-scrollbars",
          "--no-first-run",
          "--force-device-scale-factor=1",
          "--default-background-color=00000000",
          `--user-data-dir=${join(dir, `profile-${n}`)}`,
          "--window-size=800,600",
          `--screenshot=${file}`,
          pathToFileURL(html).href,
        ],
        { timeout: 60_000 },
      );
      if (!r.error && waitForPng(file, 15_000)) {
        shot = file;
        break;
      }
      failures.push(`${browser}: ${r.error?.message ?? `exit code ${r.status}`} ${r.stderr ?? ""}`.trim());
    }
    if (!shot) throw new Error(`no browser wrote a screenshot:\n${failures.join("\n")}`);
    const page = decodePng(readFileSync(shot));
    const crop = (x0) => {
      const rgba = Buffer.alloc(R * R * 4);
      for (let y = 0; y < R; y++) page.rgba.copy(rgba, y * R * 4, (y * page.w + x0) * 4, (y * page.w + x0 + R) * 4);
      return { w: R, h: R, rgba };
    };
    return { color: crop(0), gray: crop(R + 32) };
  } finally {
    try {
      // The browser may hold its profile for a moment after the screenshot is written.
      rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    } catch {
      console.warn(`could not remove the temporary folder ${dir}`);
    }
  }
}

/** A Windows icon file with one 32-bit bitmap per image. */
function encodeIco(images) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  const parts = images.map(({ size, rgba }, i) => {
    const mask = Buffer.alloc((((size + 31) >> 5) << 2) * size); // unused: the pixels have alpha
    const info = Buffer.alloc(40);
    info.writeUInt32LE(40, 0);
    info.writeInt32LE(size, 4);
    info.writeInt32LE(size * 2, 8); // pixels and mask
    info.writeUInt16LE(1, 12);
    info.writeUInt16LE(32, 14);
    const px = Buffer.alloc(size * size * 4); // BGRA, bottom row first
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const from = (y * size + x) * 4;
        const to = ((size - 1 - y) * size + x) * 4;
        px[to] = rgba[from + 2];
        px[to + 1] = rgba[from + 1];
        px[to + 2] = rgba[from];
        px[to + 3] = rgba[from + 3];
      }
    }
    const data = Buffer.concat([info, px, mask]);
    const at = 6 + 16 * i;
    head[at] = head[at + 1] = size; // 256 wraps to 0, as the format wants
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(data.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += data.length;
    return data;
  });
  return Buffer.concat([head, ...parts]);
}

// ---------------------------------------------------------------- main

const full = renderSvg(readFileSync(SRC, "utf8"));
const small = existsSync(SRC_SMALL) ? renderSvg(readFileSync(SRC_SMALL, "utf8")) : full;
mkdirSync(OUT, { recursive: true });
for (const s of SIZES) {
  const { color, gray } = s <= SMALL_MAX ? small : full;
  writeFileSync(join(OUT, `icon-${s}.png`), encodePng(s, s, resize(color, s)));
  writeFileSync(join(OUT, `icon-${s}-gray.png`), encodePng(s, s, resize(gray, s)));
}
const icoImage = (size) => ({ size, rgba: resize((size <= SMALL_MAX ? small : full).color, size) });
writeFileSync(join(OUT, "icon.ico"), encodeIco([16, 24, 32, 48, 64, 128, 256].map(icoImage)));
copyFileSync(SRC, join(OUT, "icon.svg"));
console.log(`icons: ${SIZES.join(", ")} px (color and gray) -> ${OUT}`);
