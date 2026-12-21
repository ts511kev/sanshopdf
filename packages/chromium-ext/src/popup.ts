import { ext, getMode, setMode, IS_FIREFOX, pathFromViewerUrl, viewerUrl, viewerUrlFor, type ViewerMode } from "./shared";

const msg = (k: string) => ext.i18n.getMessage(k) || k;

for (const el of document.querySelectorAll<HTMLElement>("[data-msg]")) el.textContent = msg(el.dataset.msg!);
for (const el of document.querySelectorAll<HTMLElement>("[data-title]")) {
  el.title = msg(el.dataset.title!);
  el.setAttribute("aria-label", el.title);
}

const radios = [...document.querySelectorAll<HTMLInputElement>("input[name=mode]")];
document.getElementById("version")!.textContent = `v${ext.runtime.getManifest().version}`;

async function init() {
  const mode = await getMode();
  for (const r of radios) r.checked = r.value === mode;
  for (const r of radios) r.addEventListener("change", () => r.checked && void setMode(r.value as ViewerMode));

  if (IS_FIREFOX) {
    // Firefox may install the extension without access to websites; without it no PDF is redirected.
    const all = { origins: ["<all_urls>"] };
    if (!(await ext.permissions.contains(all))) {
      const note = document.getElementById("fileNote")!;
      note.querySelector("[data-msg]")!.textContent = msg("hostAccessOff");
      const button = document.getElementById("details")!;
      button.textContent = msg("grantAccess");
      note.hidden = false;
      button.addEventListener("click", async () => {
        if (await ext.permissions.request(all)) note.hidden = true;
      });
    }
  } else if (ext.extension?.isAllowedFileSchemeAccess && !(await ext.extension.isAllowedFileSchemeAccess())) {
    const note = document.getElementById("fileNote")!;
    note.hidden = false;
    document.getElementById("details")!.addEventListener("click", () => {
      void ext.tabs.create({ url: `chrome://extensions/?id=${ext.runtime.id}` });
    });
  }
}

document.getElementById("refresh")!.addEventListener("click", async () => {
  const mode = await getMode();
  const [tab] = await ext.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url) return;
  const shown = pathFromViewerUrl(tab.url);
  if (shown) {
    // Showing SanshoPDF now.
    if (mode === "default") await ext.tabs.update(tab.id, { url: shown });
    else await ext.tabs.reload(tab.id);
  } else if (tab.url.startsWith(viewerUrl())) {
    await ext.tabs.reload(tab.id);
  } else if (mode === "sansho" && /^file:/i.test(tab.url) && !IS_FIREFOX) {
    await ext.tabs.update(tab.id, { url: viewerUrlFor(tab.url) });
  } else {
    // Network PDFs are redirected (or not) by the rules when reloaded.
    await ext.tabs.reload(tab.id, { bypassCache: true });
  }
  window.close();
});

// A blank SanshoPDF viewer, whichever viewer is chosen above. "#new" keeps a tab that
// showed a document before from reopening it (see restoreOnStart in viewer.ts).
const blank = () => `${viewerUrl()}#new`;
document.getElementById("openTab")!.addEventListener("click", async () => {
  await ext.tabs.create({ url: blank() });
  window.close();
});
document.getElementById("openWindow")!.addEventListener("click", async () => {
  await ext.windows.create({ url: blank() });
  window.close();
});
document.getElementById("openHere")!.addEventListener("click", async () => {
  const [tab] = await ext.tabs.query({ active: true, currentWindow: true });
  if (tab?.id) await ext.tabs.update(tab.id, { url: blank() });
  else await ext.tabs.create({ url: blank() });
  window.close();
});

void init();
