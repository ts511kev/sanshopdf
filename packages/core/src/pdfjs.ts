// Loads pdf.js and exposes it globally before the viewer components are evaluated
// (pdf_viewer.mjs reads `globalThis.pdfjsLib` at import time).
import * as pdfjsLib from "pdfjs-dist";

(globalThis as any).pdfjsLib = pdfjsLib;

export { pdfjsLib };
