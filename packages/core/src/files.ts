// Browser file access. Uses the File System Access API (Chrome/Edge) when present,
// so that "Save" can write back to the original file; falls back to <input>/download.
import type { DocumentSource, FileAdapter } from "./types";

const PDF_TYPES = [{ description: "PDF", accept: { "application/pdf": [".pdf"] } }];

const w = globalThis as any;
const hasFsAccess = () => typeof w.showOpenFilePicker === "function";

async function readHandle(handle: any): Promise<DocumentSource> {
  const file: File = await handle.getFile();
  return { data: new Uint8Array(await file.arrayBuffer()), name: file.name, handle };
}

async function canWrite(handle: any): Promise<boolean> {
  if (!handle || typeof handle.createWritable !== "function") return false;
  try {
    const opts = { mode: "readwrite" };
    if ((await handle.queryPermission?.(opts)) === "granted") return true;
    return (await handle.requestPermission?.(opts)) === "granted";
  } catch {
    return false;
  }
}

async function writeHandle(handle: any, data: Uint8Array) {
  const writable = await handle.createWritable();
  await writable.write(data);
  await writable.close();
}

function download(data: Uint8Array, name: string) {
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function pickWithInput(): Promise<DocumentSource | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/pdf,.pdf";
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      resolve(file ? { data: new Uint8Array(await file.arrayBuffer()), name: file.name } : null);
    });
    input.addEventListener("cancel", () => resolve(null));
    input.click();
  });
}

export const browserFiles: FileAdapter = {
  async pick() {
    if (!hasFsAccess()) return pickWithInput();
    try {
      const [handle] = await w.showOpenFilePicker({ types: PDF_TYPES, multiple: false });
      return await readHandle(handle);
    } catch (e: any) {
      if (e?.name === "AbortError") return null;
      return pickWithInput();
    }
  },

  async fromDrop(e) {
    // DataTransfer contents are only readable while the event is being dispatched,
    // so take everything needed before the first await.
    const item = [...(e.dataTransfer?.items ?? [])].find((i) => i.kind === "file");
    const file = e.dataTransfer?.files?.[0];
    const handlePromise =
      item && typeof (item as any).getAsFileSystemHandle === "function"
        ? (item as any).getAsFileSystemHandle()
        : null;
    if (handlePromise) {
      try {
        const handle = await handlePromise;
        if (handle?.kind === "file") return await readHandle(handle);
      } catch {
        /* fall through to plain file */
      }
    }
    if (!file) return null;
    return { data: new Uint8Array(await file.arrayBuffer()), name: file.name };
  },

  async save(source, data) {
    if (await canWrite(source.handle)) {
      await writeHandle(source.handle, await data());
      return source.handle;
    }
    // Cannot write back to the original: ask once where to save, then keep using it.
    return this.saveAs(source, data);
  },

  async saveAs(source, data) {
    if (typeof w.showSaveFilePicker === "function") {
      // The dialog comes first, while the click still counts as a user action; the name
      // and place are chosen there. The PDF is built only once the user has answered.
      let handle: any;
      try {
        handle = await w.showSaveFilePicker({ suggestedName: source.name, types: PDF_TYPES });
      } catch (e: any) {
        if (e?.name === "AbortError") return null;
        throw e;
      }
      await writeHandle(handle, await data());
      return handle;
    }
    // Browsers without a save dialog API: the browser decides (its "ask where to save" setting).
    download(await data(), source.name);
    return source.handle ?? "downloaded";
  },
};
