// Sends PDF navigations to the SanshoPDF viewer while it is the selected viewer.
import { ext, getMode, MODE_KEY, viewerUrl, viewerUrlFor, type ViewerMode } from "./shared";
import { trackPdfTabs } from "./pdf-tabs";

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

trackPdfTabs();
