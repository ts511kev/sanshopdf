// Reopening the last document when the page is reloaded (F5 / the reload button).
//
// Each browser tab has its own id in sessionStorage, which survives a reload of that tab
// but not a new visit. Under that id, IndexedDB keeps what is needed to open the document
// again: the file handle when there is one (read fresh, so a rebuilt PDF shows its new
// contents), otherwise a copy of the bytes. The view position is kept in sessionStorage.
import type { DocumentSource, ViewLocation } from "./types";

const DB = "sanshopdf-session";
const STORE = "docs";
let ID_KEY = "sp-session-id";
let POS_KEY = "sp-session-pos";
/** Records of other (closed) tabs beyond this many are removed. */
const KEEP = 8;

interface DocRecord {
  id: string;
  time: number;
  name: string;
  handle?: any;
  data?: Uint8Array;
}

export interface RestoredSession {
  name: string;
  /** Opens the document; `ask` may show the browser's permission prompt (needs a click). */
  open(ask: boolean): Promise<DocumentSource | null>;
  /** True when the document can be opened without asking the user. */
  ready: boolean;
  location?: ViewLocation;
}

function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function done<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function storage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

let tabId: string | null = null;

/** This tab's id, made on first use. */
function id() {
  const s = storage();
  if (!tabId) {
    tabId = s?.getItem(ID_KEY) || Math.random().toString(36).slice(2);
    s?.setItem(ID_KEY, tabId);
  }
  return tabId;
}

/**
 * `scope` separates views opened from this one (another tab or window gets a copy of
 * this tab's sessionStorage, and must not take over this tab's document).
 */
export function startSession(scope = "") {
  if (scope) {
    ID_KEY += `-${scope}`;
    POS_KEY += `-${scope}`;
  }
}

/** Remember `source` as this tab's document. */
export async function rememberDocument(source: DocumentSource) {
  try {
    const handle = source.handle && typeof (source.handle as any).getFile === "function" ? source.handle : undefined;
    const rec: DocRecord = { id: id(), time: Date.now(), name: source.name, handle, data: handle ? undefined : source.data };
    const d = await db();
    const store = d.transaction(STORE, "readwrite").objectStore(STORE);
    try {
      await done(store.put(rec));
    } catch {
      // Some handles cannot be stored; keep the bytes instead.
      await done(store.put({ ...rec, handle: undefined, data: source.data }));
    }
    const all = (await done(d.transaction(STORE, "readonly").objectStore(STORE).getAll())) as DocRecord[];
    const old = all.sort((a, b) => b.time - a.time).slice(KEEP);
    if (old.length) {
      const del = d.transaction(STORE, "readwrite").objectStore(STORE);
      for (const r of old) del.delete(r.id);
    }
    d.close();
  } catch (e) {
    console.warn("SanshoPDF: could not remember the document for reloading", e);
  }
}

/** Remember the view position of document `name` (called as the user scrolls or zooms). */
export function rememberLocation(name: string, location: ViewLocation | null) {
  if (location) storage()?.setItem(POS_KEY, JSON.stringify({ name, location }));
}

/** The remembered view position, if it belongs to document `name`. */
export function rememberedLocation(name: string): ViewLocation | undefined {
  try {
    const v = JSON.parse(storage()?.getItem(POS_KEY) ?? "null");
    return v && v.name === name ? v.location : undefined;
  } catch {
    return undefined;
  }
}

/** Forget this tab's document (e.g. after a document that cannot be reopened). */
export async function forgetDocument() {
  try {
    const d = await db();
    await done(d.transaction(STORE, "readwrite").objectStore(STORE).delete(id()));
    d.close();
  } catch {
    /* nothing to forget */
  }
  storage()?.removeItem(POS_KEY);
}

/** What this tab had open before the reload, if anything. */
export async function restoreSession(): Promise<RestoredSession | null> {
  const s = storage();
  if (!s?.getItem(ID_KEY)) return null;
  let rec: DocRecord | undefined;
  try {
    const d = await db();
    rec = (await done(d.transaction(STORE, "readonly").objectStore(STORE).get(id()))) as DocRecord | undefined;
    d.close();
  } catch {
    return null;
  }
  if (!rec) return null;
  const { name, handle, data } = rec;
  const location = rememberedLocation(name);

  if (!handle) {
    return {
      name,
      ready: !!data,
      location,
      open: async () => (data ? { data, name } : null),
    };
  }
  const opts = { mode: "read" };
  let state = "prompt";
  try {
    state = (await handle.queryPermission?.(opts)) ?? "granted";
  } catch {
    state = "prompt";
  }
  return {
    name,
    ready: state === "granted",
    location,
    async open(ask) {
      try {
        if (state !== "granted") {
          if (!ask || (await handle.requestPermission?.(opts)) !== "granted") return null;
          state = "granted";
        }
        const file: File = await handle.getFile();
        return { data: new Uint8Array(await file.arrayBuffer()), name: file.name, handle };
      } catch {
        return null;
      }
    },
  };
}
