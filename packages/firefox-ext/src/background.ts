// Firefox background. Firefox keeps blocking webRequest in Manifest V3, so web PDFs are sent to
// the viewer from onHeadersReceived instead of a declarativeNetRequest rule. Local PDFs stay in
// Firefox's own viewer: extensions cannot read local files in Firefox.
import { ext, getMode, MODE_KEY, viewerUrlFor } from "../../chromium-ext/src/shared";
import { trackPdfTabs } from "../../chromium-ext/src/pdf-tabs";

type Headers = { name: string; value?: string }[];
const header = (h: Headers | undefined, name: string) => h?.find((x) => x.name.toLowerCase() === name)?.value ?? "";

ext.webRequest.onHeadersReceived.addListener(
  async (d: { method: string; url: string; responseHeaders?: Headers }) => {
    if (d.method !== "GET") return {};
    if (!/^application\/pdf\b/i.test(header(d.responseHeaders, "content-type"))) return {};
    // Downloads stay downloads.
    if (/^\s*attachment/i.test(header(d.responseHeaders, "content-disposition"))) return {};
    if ((await getMode()) !== "sansho") return {};
    return { redirectUrl: viewerUrlFor(d.url) };
  },
  { urls: ["http://*/*", "https://*/*"], types: ["main_frame", "sub_frame"] },
  ["blocking", "responseHeaders"],
);

// Gray icon while Firefox's own viewer is selected.
async function showMode() {
  const suffix = (await getMode()) === "sansho" ? "" : "-gray";
  await ext.action.setIcon({
    path: Object.fromEntries([16, 32, 48, 128].map((s) => [s, `icons/icon-${s}${suffix}.png`])),
  });
}

ext.runtime.onInstalled.addListener(showMode);
ext.runtime.onStartup.addListener(showMode);
ext.storage.onChanged.addListener((changes: any, area: string) => {
  if (area === "local" && MODE_KEY in changes) void showMode();
});

trackPdfTabs();
