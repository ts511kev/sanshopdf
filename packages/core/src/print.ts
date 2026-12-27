// Printing renders the pages into images placed in a print-only container, so that none
// of the viewer's UI ends up on paper.
import type { PDFDocumentProxy } from "pdfjs-dist";
import { pdfjsLib } from "./pdfjs";

const PRINT_DPI = 150;

interface PrintProgress {
  /** Page `page` (from 1) is being prepared. */
  onPage?: (page: number) => void;
  /** All pages are prepared; the print dialog opens next. */
  onReady?: () => void;
}

export async function printDocument(doc: PDFDocumentProxy, { onPage, onReady }: PrintProgress = {}) {
  const holder = document.createElement("div");
  holder.className = "sp-print";
  const urls: string[] = [];
  const pageStyle = document.createElement("style");

  let size = "";
  for (let i = 1; i <= doc.numPages; i++) {
    onPage?.(i);
    const page = await doc.getPage(i);
    const vp = page.getViewport({ scale: PRINT_DPI / 72 });
    if (i === 1) {
      const base = page.getViewport({ scale: 1 });
      size = `${base.width}pt ${base.height}pt`;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({
      canvas,
      viewport: vp,
      intent: "print",
      annotationMode: pdfjsLib.AnnotationMode.ENABLE_STORAGE,
      printAnnotationStorage: doc.annotationStorage.print,
    } as any).promise;
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
    if (!blob) continue;
    const url = URL.createObjectURL(blob);
    urls.push(url);
    const img = document.createElement("img");
    img.src = url;
    holder.append(img);
    canvas.width = canvas.height = 0;
  }
  await Promise.all([...holder.querySelectorAll("img")].map((img) => img.decode().catch(() => {})));

  pageStyle.textContent = `@page { size: ${size}; margin: 0; }`;
  document.head.append(pageStyle);
  document.body.append(holder);
  document.documentElement.classList.add("sp-printing");
  onReady?.();

  const cleanup = () => {
    document.documentElement.classList.remove("sp-printing");
    holder.remove();
    pageStyle.remove();
    urls.forEach((u) => URL.revokeObjectURL(u));
  };
  await new Promise<void>((resolve) => {
    const done = () => {
      window.removeEventListener("afterprint", done);
      resolve();
    };
    window.addEventListener("afterprint", done);
    setTimeout(() => {
      window.print();
      // Some environments do not fire afterprint; print() blocks until the dialog closes.
      setTimeout(done, 500);
    }, 50);
  });
  cleanup();
}
