// SyncTeX (.synctex / .synctex.gz) reader. Coordinates are returned in PDF units (bp)
// measured from the page's top-left corner, which is how the viewer reports positions.

export interface SyncRecord {
  type: string; // one of [ ( v h x k g $
  tag: number;
  line: number;
  h: number;
  v: number;
  W: number;
  H: number;
  D: number;
}

export interface SyncData {
  inputs: Map<number, string>; // tag -> absolute path
  pages: Map<number, SyncRecord[]>;
}

const BOX_TYPES = new Set(["(", "h", "[", "v"]);
const POINT_TYPES = new Set(["x", "k", "g", "$"]);
const SP_PER_BP = 65781.76;

/** Clean a path: forward slashes and resolved dots. */
export function normalizePath(p: string): string {
  let s = p.replace(/\\/g, "/");
  const parts: string[] = [];
  for (const seg of s.split("/")) {
    if (seg === "" && parts.length) continue;
    if (seg === ".") continue;
    if (seg === ".." && parts.length > 1) {
      parts.pop();
      continue;
    }
    parts.push(seg);
  }
  return parts.join("/");
}

/** Key for comparing paths; case-insensitive for Windows drive paths. */
export function pathKey(p: string) {
  const s = normalizePath(p);
  return /^[a-zA-Z]:/.test(s) ? s.toLowerCase() : s;
}

function isAbsolute(p: string) {
  return /^([a-zA-Z]:)?[\\/]/.test(p);
}

export function resolvePath(baseDir: string, p: string) {
  return normalizePath(isAbsolute(p) ? p : `${baseDir.replace(/[\\/]+$/, "")}/${p}`);
}

const RECORD = /^([[(vhxkg$])(\d+),(\d+)(?:,-?\d+)?:(-?\d+),(-?\d+)(?::(-?\d+)(?:,(-?\d+),(-?\d+))?)?/;

export function parseSyncTex(text: string, synctexDir: string): SyncData {
  const inputs = new Map<number, string>();
  const pages = new Map<number, SyncRecord[]>();
  let unit = 1;
  let mag = 1000;
  let xOff = 0;
  let yOff = 0;
  let page = 0;
  let records: SyncRecord[] = [];
  let content = false;

  for (const raw of text.split(/\r?\n/)) {
    const line = raw;
    if (line.startsWith("Input:")) {
      const m = /^Input:(\d+):(.*)$/.exec(line);
      if (m) inputs.set(Number(m[1]), resolvePath(synctexDir, m[2]));
      continue;
    }
    if (!content) {
      if (line.startsWith("Unit:")) unit = Number(line.slice(5)) || 1;
      else if (line.startsWith("Magnification:")) mag = Number(line.slice(14)) || 1000;
      else if (line.startsWith("X Offset:")) xOff = Number(line.slice(9)) || 0;
      else if (line.startsWith("Y Offset:")) yOff = Number(line.slice(9)) || 0;
      else if (line.startsWith("Content:")) content = true;
      continue;
    }
    if (line.startsWith("Postamble:")) break;
    const c = line[0];
    if (c === "{") {
      page = parseInt(line.slice(1), 10);
      records = pages.get(page) ?? [];
      pages.set(page, records);
      continue;
    }
    if (c === "}" || c === "]" || c === ")" || c === "!") continue;
    const m = RECORD.exec(line);
    if (!m || !page) continue;
    const f = (unit * mag) / 1000 / SP_PER_BP;
    records.push({
      type: m[1],
      tag: Number(m[2]),
      line: Number(m[3]),
      h: (Number(m[4]) + xOff) * f,
      v: (Number(m[5]) + yOff) * f,
      W: m[6] ? Number(m[6]) * f : 0,
      H: m[7] ? Number(m[7]) * f : 0,
      D: m[8] ? Number(m[8]) * f : 0,
    });
  }
  return { inputs, pages };
}

/** TeX source line -> PDF position. `line` is 1-based. */
export function forwardSearch(data: SyncData, file: string, line: number) {
  const target = pathKey(file);
  const tags = [...data.inputs].filter(([, p]) => pathKey(p) === target).map(([t]) => t);
  if (!tags.length) return null;
  const tagSet = new Set(tags);

  // Lines that produced output in this file.
  const byLine = new Map<number, { page: number; rec: SyncRecord }[]>();
  for (const [page, recs] of data.pages) {
    for (const rec of recs) {
      if (!tagSet.has(rec.tag) || rec.type === "[" || rec.type === "v") continue;
      let arr = byLine.get(rec.line);
      if (!arr) byLine.set(rec.line, (arr = []));
      arr.push({ page, rec });
    }
  }
  if (!byLine.size) return null;
  let best = byLine.get(line);
  if (!best) {
    // Nearest line that has output, preferring the following lines.
    const lines = [...byLine.keys()].sort((a, b) => a - b);
    const after = lines.find((l) => l > line);
    const before = [...lines].reverse().find((l) => l < line);
    const pick = after != null && (before == null || after - line <= line - before) ? after : before!;
    best = byLine.get(pick)!;
  }
  best.sort((a, b) => a.page - b.page || a.rec.v - b.rec.v || a.rec.h - b.rec.h);
  const { page, rec } = best[0];
  return { page, x: rec.h, y: rec.v - (rec.H ? rec.H / 2 : 0) };
}

/** PDF position -> TeX source line. Returns a 1-based line. */
export function reverseSearch(data: SyncData, page: number, x: number, y: number) {
  const recs = data.pages.get(page);
  if (!recs?.length) return null;

  // Smallest horizontal box containing the point.
  let box: SyncRecord | null = null;
  let boxArea = Infinity;
  for (const r of recs) {
    if (!BOX_TYPES.has(r.type) || r.type === "[" || r.type === "v" || r.W <= 0) continue;
    if (x < r.h || x > r.h + r.W || y < r.v - r.H || y > r.v + r.D) continue;
    const area = r.W * (r.H + r.D);
    if (area < boxArea) {
      box = r;
      boxArea = area;
    }
  }

  // The closest point record on the same text line gives the most precise source line.
  const top = box ? box.v - box.H : y - 6;
  const bottom = box ? box.v + box.D : y + 6;
  let best: SyncRecord | null = null;
  let bestScore = Infinity;
  for (const r of recs) {
    if (!POINT_TYPES.has(r.type) && r.type !== "h" && r.type !== "(") continue;
    if (r.v < top - 0.5 || r.v > bottom + 0.5) continue;
    const dx = r.h <= x ? x - r.h : (r.h - x) * 3; // prefer records starting left of the point
    if (dx < bestScore) {
      best = r;
      bestScore = dx;
    }
  }
  let rec = best ?? box;
  if (!rec) {
    // Nothing on that line: nearest record anywhere on the page.
    let d = Infinity;
    for (const r of recs) {
      const dd = (r.h - x) ** 2 + (r.v - y) ** 2 * 4;
      if (dd < d) {
        d = dd;
        rec = r;
      }
    }
  }
  if (!rec) return null;
  const file = data.inputs.get(rec.tag);
  return file ? { file, line: rec.line } : null;
}
