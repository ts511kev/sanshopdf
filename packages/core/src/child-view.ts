// Opening a location of the current document in another tab or window of the same page.
// The new page announces itself to its opener, which answers with the document bytes.
import type { DocumentSource, ViewLocation } from "./types";

interface Pending {
  win: Window;
  source: DocumentSource;
  location: ViewLocation;
}

const pending = new Map<string, Pending>();
let listening = false;

function listen() {
  if (listening) return;
  listening = true;
  window.addEventListener("message", (e) => {
    const msg = e.data;
    if (!msg || msg.sp !== "ready" || typeof msg.id !== "string") return;
    const p = pending.get(msg.id);
    if (!p || e.source !== p.win) return;
    pending.delete(msg.id);
    p.win.postMessage(
      { sp: "doc", id: msg.id, name: p.source.name, url: p.source.url, data: p.source.data, location: p.location },
      "*",
    );
  });
}

export function defaultOpenView(target: "tab" | "window", source: DocumentSource, location: ViewLocation) {
  listen();
  const id = Math.random().toString(36).slice(2);
  const base = window.location.href.split("#")[0];
  const features =
    target === "window"
      ? `popup,width=${Math.round(Math.min(screen.availWidth * 0.6, 1000))},height=${Math.round(screen.availHeight * 0.8)}`
      : "";
  const win = window.open(`${base}#sp-child=${id}`, "_blank", features);
  if (win) pending.set(id, { win, source, location });
}

export function readChildRequest(): Promise<{ source: DocumentSource; location: ViewLocation } | null> | null {
  const m = /[#&]sp-child=([a-z0-9]+)/.exec(window.location.hash);
  if (!m || !window.opener) return null;
  const id = m[1];
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), 10_000);
    window.addEventListener("message", function onMsg(e) {
      const msg = e.data;
      if (!msg || msg.sp !== "doc" || msg.id !== id || e.source !== window.opener) return;
      window.removeEventListener("message", onMsg);
      clearTimeout(timer);
      resolve({ source: { data: msg.data, name: msg.name, url: msg.url }, location: msg.location });
    });
    window.opener.postMessage({ sp: "ready", id }, "*");
  });
}
