import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";

export interface PageSize {
  width: number; // PDF units at scale 1, rotation applied
  height: number;
}

/** Viewport of a page the reader has turned by `turn` degrees on top of its own rotation. */
export function turnedViewport(page: PDFPageProxy, scale: number, turn: number) {
  return page.getViewport({ scale, rotation: (page.rotate + turn) % 360 });
}

export function turnedSize({ width, height }: PageSize, turn: number): PageSize {
  return turn % 180 ? { width: height, height: width } : { width, height };
}

const cache = new WeakMap<PDFDocumentProxy, Promise<PageSize[]>>();

/** Sizes of every page. Only page dictionaries are read; nothing is rendered. */
export function getPageSizes(doc: PDFDocumentProxy): Promise<PageSize[]> {
  let p = cache.get(doc);
  if (!p) {
    p = (async () => {
      const sizes: PageSize[] = new Array(doc.numPages);
      const batch = 32;
      for (let i = 0; i < doc.numPages; i += batch) {
        const jobs = [];
        for (let j = i; j < Math.min(doc.numPages, i + batch); j++) {
          jobs.push(
            doc.getPage(j + 1).then((page) => {
              const vp = page.getViewport({ scale: 1 });
              sizes[j] = { width: vp.width, height: vp.height };
            }),
          );
        }
        await Promise.all(jobs);
      }
      return sizes;
    })();
    cache.set(doc, p);
  }
  return p;
}
