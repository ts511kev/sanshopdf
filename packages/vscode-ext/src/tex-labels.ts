// \label names and printed numbers from a LaTeX .aux file, keyed by the PDF destination
// hyperref made for them.
//
//   \newlabel{eq:main}{{1}{1}{Method}{equation.2.1}{}}  ->  "equation.2.1" => eq:main, 1
//
// Files pulled in by \include are listed in the main .aux as \@input{chapter.aux}.

/** Read the brace group starting at `i` (which must be "{"). Returns its body and the index after it. */
function group(s: string, i: number): [string, number] | null {
  if (s[i] !== "{") return null;
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    const c = s[j];
    if (c === "\\") {
      j++;
      continue;
    }
    if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return [s.slice(i + 1, j), j + 1];
  }
  return null;
}

export interface TexLabel {
  label: string;
  /** The number as printed (e.g. "2.1", "A"), if any. */
  number?: string;
}

/** Plain text of a number field: "\\relax 2.1" -> "2.1", "\\textup {(i)}" -> "(i)". */
export function plainNumber(field: string): string | undefined {
  const s = field
    // Commands whose arguments are settings, not text.
    .replace(/\\(?:fontsize\s*\{[^}]*\}\s*\{[^}]*\}|(?:text)?color\s*(?:\[[^\]]*\])?\{[^}]*\})/g, "")
    .replace(/\\[A-Za-z@]+\*?\s*/g, "")
    .replace(/\\./g, "")
    .replace(/[{}~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return s && s.length <= 24 ? s : undefined;
}

/** Parse one .aux text: the labels it defines and the other .aux files it inputs. */
export function parseAux(text: string): { labels: Record<string, TexLabel>; inputs: string[] } {
  const labels: Record<string, TexLabel> = {};
  const inputs: string[] = [];
  const re = /\\newlabel(?=\{)|\\@input(?=\{)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const name = group(text, re.lastIndex);
    if (!name) continue;
    if (m[0] === "\\@input") {
      inputs.push(name[0]);
      re.lastIndex = name[1];
      continue;
    }
    const value = group(text, name[1]);
    if (!value) continue;
    re.lastIndex = value[1];
    // Extra labels written by packages such as cleveref ("x@cref") are not the user's own.
    if (name[0].includes("@")) continue;
    const fields: string[] = [];
    let i = 0;
    while (i < value[0].length && fields.length < 5) {
      while (/\s/.test(value[0][i] ?? "")) i++;
      const f = group(value[0], i);
      if (!f) break;
      fields.push(f[0]);
      i = f[1];
    }
    // Without hyperref the entry has only two fields and there is no destination.
    const anchor = fields[3]?.trim();
    if (anchor && !(anchor in labels)) labels[anchor] = { label: name[0], number: plainNumber(fields[0]) };
  }
  return { labels, inputs };
}
