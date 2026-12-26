// Contract between the core viewer and whatever hosts it.
// The core never asks which edition it runs in; hosts describe capabilities instead.

import type { PreviewMemory } from "./preview-memory";

export interface Features {
  sidebar: boolean;
  open: boolean;
  save: boolean;
  /** Save button that writes to the open file; where the browser cannot, only "Save as" is shown. */
  overwrite: boolean;
  print: boolean;
  annotate: boolean;
  find: boolean;
  /** Button that turns the link previews off. */
  previewOff: boolean;
  linkFrames: boolean;
  dark: boolean;
  help: boolean;
  modules: boolean;
  /** Preview window button that opens the previewed area in a new tab. */
  previewNewTab: boolean;
  /** Preview window button that opens the previewed area in a separate window. */
  previewNewWindow: boolean;
}

export interface LicenseEntry {
  name: string;
  version?: string;
  license: string;
  url?: string;
  text: string;
}

export interface PdfResources {
  workerSrc: string;
  cMapUrl?: string;
  standardFontDataUrl?: string;
  wasmUrl?: string;
  iccUrl?: string;
  /** For hosts that cannot serve resource files by URL (e.g. one self-contained file). */
  readResource?: (kind: "cMapUrl" | "standardFontDataUrl" | "wasmUrl", filename: string) => Promise<Uint8Array>;
}

/** Where to open a view of the document. */
export interface ViewLocation {
  page: number; // 1-based
  /** PDF user-space coordinates of the top-left corner, if known. */
  left?: number;
  top?: number;
  scale?: number;
  /** Zoom as the zoom menu names it ("auto", "page-width", or a number), if known. */
  scaleValue?: string;
  /** How the pages are laid out (absent: "single"). */
  spread?: Spread;
  /** Degrees the pages are turned clockwise (absent: 0). */
  rotation?: number;
}

/** One page after another, two side by side, or the same with the first page on its own. */
export type Spread = "single" | "pairs" | "cover";

export interface DocumentSource {
  data: Uint8Array;
  name: string;
  /** A handle the file system adapter can write back to, if any. */
  handle?: unknown;
  /** Original location (file://, http(s)://), if any. */
  url?: string;
}

export interface FileAdapter {
  /** Ask the user for a PDF. Return null if cancelled. */
  pick(): Promise<DocumentSource | null>;
  /** Turn dropped data into a source. */
  fromDrop(e: DragEvent): Promise<DocumentSource | null>;
  /**
   * Write back to `source`. Returns the (possibly new) handle, or null if cancelled.
   * `data` builds the bytes; it is called only after any save dialog has been answered.
   */
  save(source: DocumentSource, data: () => Promise<Uint8Array>): Promise<unknown | null>;
  /** Ask for a file name and place in the system's save dialog, then write there. */
  saveAs(source: DocumentSource, data: () => Promise<Uint8Array>): Promise<unknown | null>;
}

/** What the .tex file says about a PDF destination (see SanshoViewer.setDestLabels). */
export interface DestLabel {
  label: string;
  /** The number as printed, e.g. "2.1". */
  number?: string;
}

export interface ViewerOptions {
  container: HTMLElement;
  resources: PdfResources;
  features?: Partial<Features>;
  locale?: string;
  licenses?: LicenseEntry[];
  files?: FileAdapter;
  /** Extra help sections (HTML) shown below the standard ones. */
  extraHelpKeys?: ("helpSyncTex" | "helpFileUrl")[];
  /** Open the given location in another tab/window. Defaults to a browser implementation. */
  openView?: (target: "tab" | "window", source: DocumentSource, location: ViewLocation) => void;
  /** Ctrl+click / context menu on a page: report a page position (PDF user space, origin top-left). */
  onPositionRequest?: (pos: { page: number; x: number; y: number }) => void;
  /**
   * Remember the open document and view position so that reloading the page shows them
   * again (default true). Needs IndexedDB and sessionStorage.
   */
  session?: boolean;
  /** Reopen the remembered document when the viewer starts (default true). */
  restoreOnStart?: boolean;
  /**
   * Where the preview's zoom and size and the reader's position are kept per document.
   * Defaults to localStorage, shared by pages of the same origin.
   */
  previewMemory?: PreviewMemory;
  /** Called when the document changes (opened, reloaded, saved). */
  onDocumentChanged?: (source: DocumentSource | null) => void;
}

export const defaultFeatures: Features = {
  sidebar: true,
  open: true,
  save: true,
  overwrite: typeof (globalThis as any).showSaveFilePicker === "function",
  print: true,
  annotate: true,
  find: true,
  previewOff: true,
  linkFrames: true,
  dark: true,
  help: true,
  modules: true,
  previewNewTab: true,
  previewNewWindow: true,
};
