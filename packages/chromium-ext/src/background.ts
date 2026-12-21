// Sends PDF navigations to the SanshoPDF viewer while it is the selected viewer.
import { ext, getMode, MODE_KEY, viewerUrl, viewerUrlFor, type ViewerMode } from "./shared";

const RULE_ID = 1;

async function applyMode(mode: ViewerMode) {
  const addRules =
    mode === "sansho"
      ? [
          {
            id: RULE_ID,
            priority: 1,
            action: { type: "redirect", redirect: { regexSubstitution: `${viewerUrl()}?path=\\0` } },
            condition: {
              regexFilter: "^(https?|ftp)://.*",
              resourceTypes: ["main_frame", "sub_frame"],
              requestMethods: ["get"],
              responseHeaders: [{ header: "content-type", values: ["application/pdf", "application/pdf;*"] }],
              excludedResponseHeaders: [{ header: "content-disposition", values: ["attachment*"] }],
            },
          },
        ]
      : [];
  await ext.declarativeNetRequest.updateDynamicRules({ removeRuleIds: [RULE_ID], addRules });
  // Gray icon while the browser's own viewer is selected.
  const suffix = mode === "sansho" ? "" : "-gray";
  await ext.action.setIcon({
    path: Object.fromEntries([16, 32, 48, 128].map((s) => [s, `icons/icon-${s}${suffix}.png`])),
  });
}

async function sync() {
  await applyMode(await getMode());
}

ext.runtime.onInstalled.addListener(sync);
ext.runtime.onStartup.addListener(sync);
ext.storage.onChanged.addListener((changes: any, area: string) => {
  if (area === "local" && MODE_KEY in changes) void sync();
});

// Local files are not covered by network rules.
ext.webNavigation.onBeforeNavigate.addListener(
  async (d: { tabId: number; frameId: number; url: string }) => {
    if (d.frameId !== 0) return;
    if (!/\.pdf$/i.test(new URL(d.url).pathname)) return;
    if ((await getMode()) !== "sansho") return;
    await ext.tabs.update(d.tabId, { url: viewerUrlFor(d.url) });
  },
  { url: [{ schemes: ["file"] }] },
);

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
