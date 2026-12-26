// Saving in Firefox, which has no showSaveFilePicker(): the downloads API can show the
// system's save dialog. It needs the optional "downloads" permission, asked for at the
// first save; without it, the PDF is downloaded as in a normal page,
// which Firefox may also open in a new tab.
import { browserFiles, type FileAdapter } from "@sanshopdf/core";
import { ext } from "./shared";

const PERMISSION = { permissions: ["downloads"] };
/** Refused in this page: do not ask again at every save. */
let refused = false;

async function allowed(): Promise<boolean> {
  if (refused) return false;
  let ok: boolean;
  try {
    // First thing in the click: Firefox only asks while handling one. Resolves at once if
    // the permission was granted before.
    ok = await ext.permissions.request(PERMISSION);
    refused = !ok;
  } catch (e) {
    // Could not ask; it may have been granted before, also on the add-on's settings page.
    console.warn("SanshoPDF: could not ask for the downloads permission", e);
    ok = await ext.permissions.contains(PERMISSION);
  }
  if (!ok) return false;
  // Right after the permission is granted, the API may take a moment to appear.
  for (let i = 0; i < 40 && !ext.downloads; i++) await new Promise((r) => setTimeout(r, 50));
  return !!ext.downloads;
}

/** A name the downloads API accepts. */
function safeName(name: string): string {
  const base = name
    .replace(/[\\/:*?"<>|%\p{Cc}\p{Cf}]/gu, "_")
    .replace(/\s+/g, " ")
    .replace(/\.pdf$/i, "")
    .replace(/^[.\s]+|[.\s]+$/g, "")
    .slice(0, 120);
  return `${base || "document"}.pdf`;
}

/** Waits until the file is written; the blob must live until then. */
async function finished(id: number): Promise<any> {
  for (;;) {
    const [item] = await ext.downloads.search({ id });
    if (!item) throw new Error("download lost");
    if (item.state === "complete") return item;
    if (item.state === "interrupted") throw new Error(`download failed: ${item.error}`);
    await new Promise((r) => setTimeout(r, 100));
  }
}

async function saveAs(source: Parameters<FileAdapter["saveAs"]>[0], data: () => Promise<Uint8Array>) {
  if (!(await allowed())) return browserFiles.saveAs(source, data);
  const url = URL.createObjectURL(new Blob([(await data()) as BlobPart], { type: "application/pdf" }));
  const start = (filename: string) =>
    ext.downloads.download({
      url,
      filename,
      saveAs: true,
      // Suggest the name as it is, not "name(1).pdf"; the dialog asks before replacing a file.
      conflictAction: "overwrite",
      ...(ext.extension?.inIncognitoContext ? { incognito: true } : {}),
    });
  try {
    let id: number;
    try {
      id = await start(safeName(source.name));
    } catch (e: any) {
      if (/cancell?ed/i.test(e?.message ?? "")) return null;
      if (!/filename/i.test(e?.message ?? "")) throw e;
      id = await start("document.pdf");
    }
    const item = await finished(id);
    // The next save suggests the name chosen now.
    return { name: String(item.filename).split(/[\\/]/).pop() || source.name };
  } catch (e: any) {
    if (/cancell?ed/i.test(e?.message ?? "")) return null;
    throw e;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const firefoxFiles: FileAdapter = { ...browserFiles, save: saveAs, saveAs };
