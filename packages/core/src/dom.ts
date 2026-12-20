import { icons, type IconName } from "./icons";

type Attrs = Record<string, string | number | boolean | null | undefined | EventListener>;

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: (Node | string | null | undefined | false)[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on") && typeof v === "function") {
      el.addEventListener(k.slice(2), v as EventListener);
    } else if (k === "class") {
      el.className = String(v);
    } else if (k === "html") {
      el.innerHTML = String(v);
    } else {
      el.setAttribute(k, v === true ? "" : String(v));
    }
  }
  for (const c of children) {
    if (c == null || c === false) continue;
    el.append(c);
  }
  return el;
}

export function iconButton(icon: IconName, title: string, onClick?: (e: MouseEvent) => void, extraClass = "") {
  const b = h("button", {
    type: "button",
    class: `sp-btn ${extraClass}`.trim(),
    title,
    "aria-label": title,
    html: icons[icon],
  });
  if (onClick) b.addEventListener("click", onClick as EventListener);
  return b;
}

export function setPressed(el: HTMLElement, on: boolean) {
  el.setAttribute("aria-pressed", on ? "true" : "false");
}

export function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}
