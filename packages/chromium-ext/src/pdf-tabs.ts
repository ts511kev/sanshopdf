// Shared by the Chromium and Firefox backgrounds.
import { ext, getMode, viewerUrlFor } from "./shared";

// Web PDFs the browser's own viewer showed, by tab. When SanshoPDF is chosen afterwards, the
// browser's reload button may get a "not modified" answer without a content type, which the
// redirect rule cannot recognise; these tabs are sent to the viewer here instead.
const PDF_TABS = "pdfTabs";

async function pdfTabs(): Promise<Record<string, string>> {
  return (await ext.storage.session.get(PDF_TABS))?.[PDF_TABS] ?? {};
}

async function rememberPdfTab(tabId: number, url: string | null) {
  const tabs = await pdfTabs();
  if (url) tabs[tabId] = url;
  else delete tabs[tabId];
  await ext.storage.session.set({ [PDF_TABS]: tabs });
}

export function trackPdfTabs() {
  ext.webRequest.onHeadersReceived.addListener(
    (d: { tabId: number; url: string; responseHeaders?: { name: string; value?: string }[] }) => {
      if (d.tabId < 0) return;
      const type = d.responseHeaders?.find((x) => x.name.toLowerCase() === "content-type")?.value ?? "";
      if (/^application\/pdf/i.test(type)) void rememberPdfTab(d.tabId, d.url);
    },
    { urls: ["http://*/*", "https://*/*"], types: ["main_frame"] },
    ["responseHeaders"],
  );

  ext.webNavigation.onBeforeNavigate.addListener(
    async (d: { tabId: number; frameId: number; url: string }) => {
      if (d.frameId !== 0) return;
      const known = (await pdfTabs())[d.tabId];
      if (!known) return;
      if (known !== d.url) return void rememberPdfTab(d.tabId, null);
      if ((await getMode()) !== "sansho") return;
      await rememberPdfTab(d.tabId, null);
      await ext.tabs.update(d.tabId, { url: viewerUrlFor(d.url) });
    },
    { url: [{ schemes: ["http", "https"] }] },
  );

  ext.tabs.onRemoved.addListener((tabId: number) => void rememberPdfTab(tabId, null));
}
