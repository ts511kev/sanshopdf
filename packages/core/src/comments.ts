// Comments on annotations (text, highlight, ink).
//
// pdf.js stores a comment on each annotation editor and writes it into the PDF as the
// annotation's contents, but leaves the user interface to the application: it calls a
// "comment manager" to show the edit dialog and the popup. This is that manager.

import { h } from "./dom";

type Translate = (key: "comment" | "commentPlaceholder" | "commentSave" | "commentCancel" | "commentEdit" | "commentDelete") => string;

/** An annotation editor, or an annotation already in the PDF (pdf.js objects). */
type Target = any;

export class CommentManager {
  private dialog: HTMLDivElement;
  private input: HTMLTextAreaElement;
  private popup: HTMLDivElement;
  private popupText: HTMLDivElement;
  private popupDate: HTMLDivElement;
  private editing: { target: Target; uiManager: any } | null = null;
  private shown: Target = null;
  private pinned = false;

  constructor(
    private root: HTMLElement,
    private t: Translate,
  ) {
    this.input = h("textarea", { class: "sp-comment-input", rows: "5", placeholder: t("commentPlaceholder") });
    this.input.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Escape") this.closeDialog();
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) this.saveDialog();
    });
    this.dialog = h(
      "div",
      { class: "sp-comment-dialog sp-hidden", role: "dialog", "aria-label": t("comment") },
      h("div", { class: "sp-comment-title" }, t("comment")),
      this.input,
      h(
        "div",
        { class: "sp-comment-buttons" },
        h("button", { type: "button", onclick: () => this.closeDialog() }, t("commentCancel")),
        h("button", { type: "button", class: "sp-primary", onclick: () => this.saveDialog() }, t("commentSave")),
      ),
    );
    this.popupDate = h("div", { class: "sp-comment-date" });
    this.popupText = h("div", { class: "sp-comment-text" });
    this.popup = h(
      "div",
      { class: "sp-comment-popup sp-hidden", role: "tooltip" },
      h(
        "div",
        { class: "sp-comment-head" },
        this.popupDate,
        h("button", { type: "button", onclick: () => this.editShown() }, t("commentEdit")),
        h("button", { type: "button", onclick: () => this.deleteShown() }, t("commentDelete")),
      ),
      this.popupText,
    );
    for (const el of [this.dialog, this.popup]) {
      el.addEventListener("pointerdown", (e) => e.stopPropagation());
      root.append(el);
    }
    root.ownerDocument.addEventListener("pointerdown", (e) => {
      if (this.pinned && !this.popup.contains(e.target as Node)) this.hidePopup();
    });
  }

  // ---------------------------------------------------------------- called by pdf.js

  get dialogElement() {
    return this.dialog;
  }

  showDialog(uiManager: any, target: Target, posX: number, posY: number) {
    this.hidePopup();
    this.editing = { target, uiManager };
    this.input.value = textOf(target);
    this.dialog.classList.remove("sp-hidden");
    this.place(this.dialog, posX, posY);
    this.input.focus();
  }

  toggleCommentPopup(target: Target, isSelected: boolean, visibility?: boolean) {
    if (isSelected) {
      if (this.pinned && this.shown === target) this.hidePopup();
      else this.showPopup(target, true);
      return;
    }
    if (this.pinned) return;
    if (visibility) this.showPopup(target, false);
    else if (visibility === false) this.hidePopup();
  }

  makeCommentColor(color: unknown, opacity = 1) {
    let rgb: number[] | null = null;
    if (Array.isArray(color) || ArrayBuffer.isView(color)) rgb = Array.from(color as ArrayLike<number>).slice(0, 3);
    else if (typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color))
      rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    if (!rgb) return null;
    // Lighten towards white so the button reads like a sticky note in that colour.
    const mix = (c: number) => Math.round(255 - (255 - c) * Math.min(1, opacity) * 0.6);
    return `rgb(${rgb.map(mix).join(" ")})`;
  }

  updateComment() {
    if (this.shown) this.fillPopup(this.shown);
  }
  updatePopupColor() {}
  removeComments() {
    this.hidePopup();
  }
  destroyPopup() {
    this.hidePopup();
  }
  setSidebarUiManager() {}
  showSidebar() {}
  hideSidebar() {}
  destroy() {
    this.closeDialog();
    this.hidePopup();
  }

  // ---------------------------------------------------------------- dialog

  private saveDialog() {
    const e = this.editing;
    if (!e) return;
    const text = this.input.value.trim();
    if (text) e.target.comment = text;
    else this.remove(e.target);
    this.closeDialog();
  }

  private closeDialog() {
    this.dialog.classList.add("sp-hidden");
    this.editing = null;
  }

  // ---------------------------------------------------------------- popup

  private showPopup(target: Target, pin: boolean) {
    const text = textOf(target);
    if (!text) return;
    this.shown = target;
    this.pinned = pin;
    this.fillPopup(target);
    this.popup.classList.toggle("sp-pinned", pin);
    this.popup.classList.remove("sp-hidden");
    const pos = target.commentPopupPosition as [number, number] | null;
    const parent = target.parentBoundingClientRect as DOMRect | undefined;
    if (pos && parent) this.place(this.popup, parent.x + pos[0] * parent.width, parent.y + pos[1] * parent.height);
    target.setCommentButtonStates?.({ selected: pin, hasPopup: true });
  }

  private fillPopup(target: Target) {
    this.popupText.textContent = textOf(target);
    const d = dateOf(target);
    this.popupDate.textContent = d ? d.toLocaleString() : "";
  }

  private hidePopup() {
    this.shown?.setCommentButtonStates?.({ selected: false, hasPopup: false });
    this.popup.classList.add("sp-hidden");
    this.shown = null;
    this.pinned = false;
  }

  private editShown() {
    const target = this.shown;
    if (!target) return;
    const r = this.popup.getBoundingClientRect();
    this.hidePopup();
    this.showDialog(target._uiManager ?? null, target, r.x, r.y);
  }

  private deleteShown() {
    const target = this.shown;
    if (!target) return;
    this.hidePopup();
    this.remove(target);
  }

  private remove(target: Target) {
    // Editors delete through pdf.js so the deletion can be undone; annotations from the file
    // are marked as deleted.
    if (target._uiManager?.deleteComment) target._uiManager.deleteComment(target, target.comment);
    else target.comment = null;
  }

  /** Places a floating box at a viewport position, kept inside the viewer. */
  private place(el: HTMLElement, x: number, y: number) {
    const box = this.root.getBoundingClientRect();
    const w = el.offsetWidth;
    const hgt = el.offsetHeight;
    const left = Math.min(Math.max(x - box.x, 4), box.width - w - 4);
    const top = Math.min(Math.max(y - box.y + 4, 4), box.height - hgt - 4);
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  }
}

function textOf(target: Target): string {
  const c = target?.comment;
  if (typeof c === "string") return c;
  if (c && typeof c === "object" && !c.deleted) return c.text ?? "";
  return "";
}

function dateOf(target: Target): Date | null {
  const c = target?.comment;
  if (c && typeof c === "object" && c.date) return new Date(c.date);
  const d = target?.getData?.();
  const raw = d?.modificationDate ?? d?.creationDate;
  if (typeof raw === "string") {
    const m = raw.match(/^D:(\d{4})(\d{2})(\d{2})(\d{2})?(\d{2})?(\d{2})?/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0));
  }
  return null;
}
