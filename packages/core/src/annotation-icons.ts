// pdf.js annotation icons, embedded so that every host can show them without serving files.
import check from "pdfjs-dist/web/images/annotation-check.svg";
import comment from "pdfjs-dist/web/images/annotation-comment.svg";
import help from "pdfjs-dist/web/images/annotation-help.svg";
import insert from "pdfjs-dist/web/images/annotation-insert.svg";
import key from "pdfjs-dist/web/images/annotation-key.svg";
import newparagraph from "pdfjs-dist/web/images/annotation-newparagraph.svg";
import noicon from "pdfjs-dist/web/images/annotation-noicon.svg";
import note from "pdfjs-dist/web/images/annotation-note.svg";
import paperclip from "pdfjs-dist/web/images/annotation-paperclip.svg";
import paragraph from "pdfjs-dist/web/images/annotation-paragraph.svg";
import pushpin from "pdfjs-dist/web/images/annotation-pushpin.svg";

const ICONS: Record<string, string> = { check, comment, help, insert, key, newparagraph, noicon, note, paperclip, paragraph, pushpin };

/** Replace annotation icon images in `root` with embedded ones. */
export function fixAnnotationIcons(root: ParentNode) {
  for (const img of root.querySelectorAll<HTMLImageElement>(".annotationLayer img")) {
    const m = /annotation-(\w+)\.svg$/.exec(img.getAttribute("src") || "");
    const url = m && ICONS[m[1]];
    if (url) img.src = url;
  }
}
