// What is remembered per document: the zoom the user chose for the reference preview, the
// size its window was given, and where the reader was. Kept by document fingerprint, so
// another tab or window showing the same PDF finds it too.
import type { ViewLocation } from "./types";

export interface PreviewPrefs {
  /** PDF scale chosen with the zoom buttons (absent: fit the page width). */
  scale?: number;
  width?: number;
  height?: number;
  /** Where the main window was, to start there the next time. */
  view?: ViewLocation;
}

export interface PreviewMemory {
  get(key: string): PreviewPrefs | undefined;
  set(key: string, prefs: PreviewPrefs): void;
}

const STORAGE_KEY = "sp-preview-prefs";
/** Documents beyond this many (least recently changed first) are forgotten. */
const KEEP = 50;

type Stored = Record<string, PreviewPrefs & { time: number }>;

/** Trim to the most recently changed entries. */
export function trimPrefs(all: Stored): Stored {
  const keys = Object.keys(all);
  if (keys.length <= KEEP) return all;
  keys.sort((a, b) => all[b].time - all[a].time);
  return Object.fromEntries(keys.slice(0, KEEP).map((k) => [k, all[k]]));
}

/** Memory in localStorage, shared by every page of the same origin. */
export function localPreviewMemory(): PreviewMemory {
  const read = (): Stored => {
    try {
      return JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "{}") ?? {};
    } catch {
      return {};
    }
  };
  return {
    get: (key) => {
      const p = read()[key];
      if (!p) return undefined;
      const { time: _, ...prefs } = p;
      return prefs;
    },
    set: (key, prefs) => {
      try {
        const all = read();
        all[key] = { ...prefs, time: Date.now() };
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimPrefs(all)));
      } catch {
        // Storage unavailable or full: the preview simply starts fresh next time.
      }
    },
  };
}
