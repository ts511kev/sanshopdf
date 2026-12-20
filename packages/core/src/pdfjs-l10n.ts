// Strings for the parts of the page that pdf.js builds itself (annotation editor toolbars,
// comment buttons, resize handles, announcements). pdf.js marks those elements with
// data-l10n-id and asks a localisation object to fill them in; its own one only ships
// English, so this one supplies Japanese and English from the tables below.

type Entry = { value?: string; attrs?: Record<string, string> };
type Table = Record<string, Entry>;

const t = (title: string): Entry => ({ attrs: { title } });
const al = (label: string): Entry => ({ attrs: { "aria-label": label } });
// Buttons draw their icon with CSS, so they get a title and label but no text.
const both = (s: string): Entry => ({ attrs: { title: s, "aria-label": s } });

const ja: Table = {
  "pdfjs-editor-remove-ink-button": t("ペンの削除"),
  "pdfjs-editor-remove-freetext-button": t("テキストの削除"),
  "pdfjs-editor-remove-highlight-button": t("マーカーの削除"),
  "pdfjs-editor-remove-stamp-button": t("画像の削除"),
  "pdfjs-editor-remove-signature-button": t("署名の削除"),
  "pdfjs-editor-add-comment-button": t("コメントの追加"),
  "pdfjs-show-comment-button": t("コメントの表示"),
  "pdfjs-editor-comment-button": both("コメント"),
  "pdfjs-comment-floating-button": both("コメント"),
  "pdfjs-highlight-floating-button1": both("マーカー"),
  "pdfjs-editor-colorpicker-button": t("色の変更"),
  "pdfjs-editor-colorpicker-dropdown": al("色の選択肢"),
  "pdfjs-editor-colorpicker-yellow": t("黄"),
  "pdfjs-editor-colorpicker-green": t("緑"),
  "pdfjs-editor-colorpicker-blue": t("青"),
  "pdfjs-editor-colorpicker-pink": t("ピンク"),
  "pdfjs-editor-colorpicker-red": t("赤"),
  "pdfjs-editor-highlight-colorpicker-label": { value: "マーカーの色" },
  "pdfjs-editor-highlight-show-all-button": t("すべて表示"),
  "pdfjs-editor-highlight-show-all-button-label": { value: "すべて表示" },
  "pdfjs-editor-free-highlight-thickness-input": { value: "太さ" },
  "pdfjs-editor-free-highlight-thickness-title": t("文字以外をなぞるときの太さ"),
  "pdfjs-free-text2": { attrs: { "aria-label": "テキストエディター", "default-content": "入力してください…" } },
  "pdfjs-editor-highlight-editor": al("マーカー"),
  "pdfjs-editor-ink-editor": al("ペン"),
  "pdfjs-editor-stamp-editor": al("画像"),
  "pdfjs-editor-resizer-top-left": al("左上の角 — サイズ変更"),
  "pdfjs-editor-resizer-top-middle": al("上辺の中央 — サイズ変更"),
  "pdfjs-editor-resizer-top-right": al("右上の角 — サイズ変更"),
  "pdfjs-editor-resizer-middle-right": al("右辺の中央 — サイズ変更"),
  "pdfjs-editor-resizer-bottom-right": al("右下の角 — サイズ変更"),
  "pdfjs-editor-resizer-bottom-middle": al("下辺の中央 — サイズ変更"),
  "pdfjs-editor-resizer-bottom-left": al("左下の角 — サイズ変更"),
  "pdfjs-editor-resizer-middle-left": al("左辺の中央 — サイズ変更"),
  "pdfjs-editor-highlight-added-alert": { value: "マーカーを追加しました" },
  "pdfjs-editor-freetext-added-alert": { value: "テキストを追加しました" },
  "pdfjs-editor-ink-added-alert": { value: "ペンの線を追加しました" },
  "pdfjs-editor-stamp-added-alert": { value: "画像を追加しました" },
  "pdfjs-editor-undo-bar-message-highlight": { value: "マーカーを削除しました" },
  "pdfjs-editor-undo-bar-message-freetext": { value: "テキストを削除しました" },
  "pdfjs-editor-undo-bar-message-ink": { value: "ペンの線を削除しました" },
  "pdfjs-editor-undo-bar-message-stamp": { value: "画像を削除しました" },
  "pdfjs-editor-undo-bar-message-comment": { value: "コメントを削除しました" },
  "pdfjs-editor-undo-bar-message-multiple": { value: "{ $count } 個の注釈を削除しました" },
  "pdfjs-editor-undo-bar-undo-button": t("元に戻す"),
  "pdfjs-editor-undo-bar-undo-button-label": { value: "元に戻す" },
  "pdfjs-editor-undo-bar-close-button": t("閉じる"),
  "pdfjs-editor-undo-bar-close-button-label": { value: "閉じる" },
  "pdfjs-text-annotation-type": { attrs: { alt: "[{ $type } 注釈]" } },
  "pdfjs-page-landmark": al("{ $page } ページ"),
  "pdfjs-annotation-date-time-string": { value: "{ $dateObj }" },
  "pdfjs-loading-error": { value: "PDFの読み込み中にエラーが発生しました。" },
  "pdfjs-invalid-file-error": { value: "PDFファイルが無効か、壊れています。" },
  "pdfjs-rendering-error": { value: "ページの描画中にエラーが発生しました。" },
};

const en: Table = {
  "pdfjs-editor-remove-ink-button": t("Remove drawing"),
  "pdfjs-editor-remove-freetext-button": t("Remove text"),
  "pdfjs-editor-remove-highlight-button": t("Remove highlight"),
  "pdfjs-editor-remove-stamp-button": t("Remove image"),
  "pdfjs-editor-remove-signature-button": t("Remove signature"),
  "pdfjs-editor-add-comment-button": t("Add comment"),
  "pdfjs-show-comment-button": t("Show comment"),
  "pdfjs-editor-comment-button": both("Comment"),
  "pdfjs-comment-floating-button": both("Comment"),
  "pdfjs-highlight-floating-button1": both("Highlight"),
  "pdfjs-editor-colorpicker-button": t("Change color"),
  "pdfjs-editor-colorpicker-dropdown": al("Color choices"),
  "pdfjs-editor-colorpicker-yellow": t("Yellow"),
  "pdfjs-editor-colorpicker-green": t("Green"),
  "pdfjs-editor-colorpicker-blue": t("Blue"),
  "pdfjs-editor-colorpicker-pink": t("Pink"),
  "pdfjs-editor-colorpicker-red": t("Red"),
  "pdfjs-editor-highlight-colorpicker-label": { value: "Highlight color" },
  "pdfjs-editor-highlight-show-all-button": t("Show all"),
  "pdfjs-editor-highlight-show-all-button-label": { value: "Show all" },
  "pdfjs-editor-free-highlight-thickness-input": { value: "Thickness" },
  "pdfjs-editor-free-highlight-thickness-title": t("Thickness when highlighting items other than text"),
  "pdfjs-free-text2": { attrs: { "aria-label": "Text editor", "default-content": "Start typing…" } },
  "pdfjs-editor-highlight-editor": al("Highlight"),
  "pdfjs-editor-ink-editor": al("Drawing"),
  "pdfjs-editor-stamp-editor": al("Image"),
  "pdfjs-editor-resizer-top-left": al("Top left corner — resize"),
  "pdfjs-editor-resizer-top-middle": al("Top middle — resize"),
  "pdfjs-editor-resizer-top-right": al("Top right corner — resize"),
  "pdfjs-editor-resizer-middle-right": al("Middle right — resize"),
  "pdfjs-editor-resizer-bottom-right": al("Bottom right corner — resize"),
  "pdfjs-editor-resizer-bottom-middle": al("Bottom middle — resize"),
  "pdfjs-editor-resizer-bottom-left": al("Bottom left corner — resize"),
  "pdfjs-editor-resizer-middle-left": al("Middle left — resize"),
  "pdfjs-editor-highlight-added-alert": { value: "Highlight added" },
  "pdfjs-editor-freetext-added-alert": { value: "Text added" },
  "pdfjs-editor-ink-added-alert": { value: "Drawing added" },
  "pdfjs-editor-stamp-added-alert": { value: "Image added" },
  "pdfjs-editor-undo-bar-message-highlight": { value: "Highlight removed" },
  "pdfjs-editor-undo-bar-message-freetext": { value: "Text removed" },
  "pdfjs-editor-undo-bar-message-ink": { value: "Drawing removed" },
  "pdfjs-editor-undo-bar-message-stamp": { value: "Image removed" },
  "pdfjs-editor-undo-bar-message-comment": { value: "Comment removed" },
  "pdfjs-editor-undo-bar-message-multiple": { value: "{ $count } annotations removed" },
  "pdfjs-editor-undo-bar-undo-button": t("Undo"),
  "pdfjs-editor-undo-bar-undo-button-label": { value: "Undo" },
  "pdfjs-editor-undo-bar-close-button": t("Close"),
  "pdfjs-editor-undo-bar-close-button-label": { value: "Close" },
  "pdfjs-text-annotation-type": { attrs: { alt: "[{ $type } Annotation]" } },
  "pdfjs-page-landmark": al("Page { $page }"),
  "pdfjs-annotation-date-time-string": { value: "{ $dateObj }" },
  "pdfjs-loading-error": { value: "An error occurred while loading the PDF." },
  "pdfjs-invalid-file-error": { value: "Invalid or corrupted PDF file." },
  "pdfjs-rendering-error": { value: "An error occurred while rendering the page." },
};

function format(s: string, args: Record<string, unknown> | null | undefined): string {
  return s.replace(/\{\s*\$(\w+)\s*\}/g, (_, k) => {
    const v = args?.[k];
    if (v instanceof Date) return v.toLocaleString();
    return v == null ? "" : String(v);
  });
}

/** Implements the localisation interface pdf.js viewer components expect. */
export class PdfjsL10n {
  private table: Table;
  private lang: string;
  private observers = new Map<Element, MutationObserver>();

  constructor(locale?: string) {
    const lang = (locale || (typeof navigator !== "undefined" ? navigator.language : "en") || "en").toLowerCase();
    this.lang = lang;
    this.table = lang.startsWith("ja") ? ja : en;
  }

  getLanguage() {
    return this.lang;
  }
  getDirection() {
    return "ltr";
  }

  async get(ids: string | string[], args: Record<string, unknown> | null = null) {
    const one = (id: string) => {
      const e = this.table[id] ?? en[id];
      return e?.value !== undefined ? format(e.value, args) : undefined;
    };
    return Array.isArray(ids) ? ids.map(one) : one(ids);
  }

  async translate(root: Element) {
    this.translateTree(root);
    if (this.observers.has(root)) return;
    const mo = new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === "attributes") this.apply(r.target as Element);
        else for (const n of r.addedNodes) if (n.nodeType === 1) this.translateTree(n as Element);
      }
    });
    mo.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-l10n-id", "data-l10n-args"] });
    this.observers.set(root, mo);
  }

  async translateOnce(el: Element) {
    this.translateTree(el);
  }

  async destroy() {
    for (const mo of this.observers.values()) mo.disconnect();
    this.observers.clear();
  }
  pause() {}
  resume() {}

  private translateTree(root: Element) {
    if (root.hasAttribute?.("data-l10n-id")) this.apply(root);
    for (const el of root.querySelectorAll?.("[data-l10n-id]") ?? []) this.apply(el);
  }

  private apply(el: Element) {
    const id = el.getAttribute("data-l10n-id");
    if (!id) return;
    const e = this.table[id] ?? en[id];
    if (!e) return;
    let args: Record<string, unknown> | null = null;
    const raw = el.getAttribute("data-l10n-args");
    if (raw) {
      try {
        args = JSON.parse(raw);
      } catch {
        /* ignore */
      }
    }
    if (e.value !== undefined && !el.children.length) el.textContent = format(e.value, args);
    for (const [k, v] of Object.entries(e.attrs ?? {})) el.setAttribute(k, format(v, args));
  }
}
