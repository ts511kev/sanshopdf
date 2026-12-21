// Browser-extension helpers. Everything that touches the extension API lives in this
// package (not in core), so a Firefox build can swap these pieces later.

export type ViewerMode = "sansho" | "default";
export const MODE_KEY = "viewerMode";
export const DEFAULT_MODE: ViewerMode = "sansho";

export const ext: any = (globalThis as any).browser ?? (globalThis as any).chrome;

declare const __SP_FIREFOX__: boolean | undefined;
/** Set by the Firefox build (packages/firefox-ext), which reuses this package's pages. */
export const IS_FIREFOX = typeof __SP_FIREFOX__ !== "undefined" && __SP_FIREFOX__;

export const viewerUrl = () => ext.runtime.getURL("viewer.html");

export function viewerUrlFor(pdfUrl: string) {
  return `${viewerUrl()}?path=${encodeURIComponent(pdfUrl)}`;
}

/** The PDF location held in a viewer URL, or null. Accepts encoded and raw (redirected) forms. */
export function pathFromViewerUrl(href: string): string | null {
  const base = viewerUrl();
  if (!href.startsWith(base)) return null;
  const i = href.indexOf("path=");
  if (i < 0) return null;
  let raw = href.slice(i + 5);
  const hash = raw.indexOf("#sp-child=");
  if (hash >= 0) raw = raw.slice(0, hash);
  if (/^(https?|file|ftp)%3A/i.test(raw)) {
    try {
      raw = decodeURIComponent(raw);
    } catch {
      /* keep raw */
    }
  }
  return raw || null;
}

export async function getMode(): Promise<ViewerMode> {
  const r = await ext.storage.local.get(MODE_KEY);
  return r?.[MODE_KEY] === "default" ? "default" : DEFAULT_MODE;
}

export function setMode(mode: ViewerMode) {
  return ext.storage.local.set({ [MODE_KEY]: mode });
}
