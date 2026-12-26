import { h, iconButton } from "./dom";
import type { I18nKey, T } from "./i18n";
import { icons, type IconName } from "./icons";
import type { Features, LicenseEntry } from "./types";
import { VERSION } from "./version";

function openDialog(root: HTMLElement, t: T, title: string, body: Node) {
  // Dialogs follow the viewer's dark mode (the root's class), not only the system's.
  const dark = root.classList.contains("sp-dark");
  const dlg = h("dialog", { class: dark ? "sp-dialog sp-dialog-dark" : "sp-dialog" });
  dlg.append(
    h("div", { class: "sp-dialog-head" }, h("span", {}, title), iconButton("close", t("close"), () => dlg.close())),
    h("div", { class: "sp-dialog-body" }, body),
  );
  dlg.addEventListener("close", () => dlg.remove());
  dlg.addEventListener("click", (e) => {
    if (e.target === dlg) dlg.close();
  });
  root.append(dlg);
  dlg.showModal();
}

/** A button in the help window. Its name is the button's own title. */
interface HelpButton {
  icon: IconName;
  name: I18nKey;
  desc: I18nKey;
  keys?: string;
  /** Listed only when the viewer has this feature, i.e. shows the button. */
  feature?: keyof Features;
}

interface HelpSection {
  /** Heading below the window's own; the preview window needs none. */
  title?: I18nKey;
  feature?: keyof Features;
  buttons: HelpButton[];
  more?: I18nKey;
}

const MAIN_HELP: HelpSection[] = [
  {
    title: "helpFile",
    buttons: [
      { icon: "open", name: "open", desc: "helpOpen", keys: "Ctrl+O", feature: "open" },
      { icon: "save", name: "save", desc: "helpSave", keys: "Ctrl+S", feature: "overwrite" },
      { icon: "saveAs", name: "saveAs", desc: "helpSaveAs", keys: "Ctrl+Shift+S", feature: "save" },
      { icon: "print", name: "print", desc: "helpPrint", keys: "Ctrl+P", feature: "print" },
    ],
  },
  {
    title: "helpView",
    buttons: [
      { icon: "sidebar", name: "sidebar", desc: "helpSidebar", feature: "sidebar" },
      { icon: "back", name: "back", desc: "helpBack", keys: "Alt+←" },
      { icon: "forward", name: "forward", desc: "helpForward", keys: "Alt+→" },
      { icon: "pageUp", name: "prevPage", desc: "helpPrevPage", keys: "PageUp" },
      { icon: "pageDown", name: "nextPage", desc: "helpNextPage", keys: "PageDown" },
      { icon: "zoomOut", name: "zoomOut", desc: "helpZoomOut", keys: "Ctrl+-" },
      { icon: "zoomIn", name: "zoomIn", desc: "helpZoomIn", keys: "Ctrl++" },
      { icon: "zoomReset", name: "zoomReset", desc: "helpZoomReset", keys: "Ctrl+0" },
      { icon: "spread", name: "spread", desc: "helpSpread" },
      { icon: "rotate", name: "rotate", desc: "helpRotate" },
      { icon: "previewOff", name: "previewOff", desc: "helpPreviewOff", feature: "previewOff" },
      { icon: "linkFrames", name: "linkFrames", desc: "helpLinkFrames", feature: "linkFrames" },
      { icon: "dark", name: "dark", desc: "helpDark", feature: "dark" },
      { icon: "find", name: "find", desc: "helpFind", keys: "Ctrl+F", feature: "find" },
    ],
    more: "helpViewMore",
  },
  {
    title: "helpNotes",
    feature: "annotate",
    buttons: [
      { icon: "select", name: "select", desc: "helpSelect" },
      { icon: "text", name: "text", desc: "helpText" },
      { icon: "marker", name: "marker", desc: "helpMarker" },
      { icon: "pen", name: "pen", desc: "helpPen" },
    ],
    more: "helpNotesMore",
  },
];

const PREVIEW_HELP: HelpSection[] = [
  {
    buttons: [
      { icon: "pageUp", name: "prevPage", desc: "helpPrevPage" },
      { icon: "pageDown", name: "nextPage", desc: "helpNextPage" },
      { icon: "zoomOut", name: "zoomOut", desc: "helpZoomOut" },
      { icon: "zoomIn", name: "zoomIn", desc: "helpZoomIn" },
      { icon: "zoomReset", name: "zoomReset", desc: "helpPreviewZoomReset" },
      { icon: "jump", name: "jump", desc: "helpJump" },
      { icon: "newTab", name: "newTab", desc: "helpNewTab", feature: "previewNewTab" },
      { icon: "newWindow", name: "newWindow", desc: "helpNewWindow", feature: "previewNewWindow" },
      { icon: "pin", name: "pin", desc: "helpPin" },
      { icon: "close", name: "close", desc: "helpClose" },
    ],
    more: "helpPreviewMore",
  },
];

/** "[button]  name  (shortcut)  : what it does" for every button, then the other operations. */
function helpSections(t: T, features: Features, sections: HelpSection[]) {
  const has = (x: { feature?: keyof Features }) => !x.feature || features[x.feature];
  const out: Node[] = [];
  for (const section of sections.filter(has)) {
    const buttons = section.buttons.filter(has);
    if (!buttons.length && !section.more) continue;
    if (section.title) out.push(h("h3", {}, t(section.title)));
    const rows = buttons.map((b) =>
      h(
        "div",
        { class: "sp-help-row" },
        h("span", { class: "sp-help-icon", html: icons[b.icon] }),
        h("span", { class: "sp-help-name" }, t(b.name), b.keys ? h("span", { class: "sp-help-keys" }, ` (${b.keys})`) : null),
        h("span", { class: "sp-help-desc" }, t(b.desc)),
      ),
    );
    if (rows.length) out.push(h("div", { class: "sp-help-buttons" }, ...rows));
    if (section.more) out.push(h("ul", { html: t(section.more) }));
  }
  return out;
}

/** `licenses` set: the help window links to the module and licence list. */
export function showHelp(
  root: HTMLElement,
  t: T,
  features: Features,
  extra: ("helpSyncTex" | "helpFileUrl")[],
  licenses?: LicenseEntry[],
) {
  const body = h(
    "div",
    {},
    h("h2", {}, t("helpMain")),
    ...helpSections(t, features, MAIN_HELP),
    h("div", { html: extra.map((k) => t(k)).join("") }),
    h("h2", {}, t("helpPreview")),
    ...helpSections(t, features, PREVIEW_HELP),
  );
  const foot = h("div", { class: "sp-help-foot" });
  if (licenses) {
    const link = h("button", { type: "button", class: "sp-linkbtn" }, t("modules"));
    link.addEventListener("click", () => showModules(root, t, licenses));
    foot.append(link);
  }
  foot.append(h("div", { class: "sp-version" }, `SanshoPDF ${t("version")} ${VERSION}`));
  body.append(foot);
  openDialog(root, t, t("help"), body);
}

export function showModules(root: HTMLElement, t: T, licenses: LicenseEntry[]) {
  const body = h("div");
  for (const m of licenses) {
    const head = h(
      "div",
      {},
      h("span", { class: "sp-module-name" }, m.name),
      " ",
      h("span", { class: "sp-module-meta" }, [m.version, m.license].filter(Boolean).join(" · ")),
    );
    const link = m.url ? h("div", {}, h("a", { href: m.url, target: "_blank", rel: "noopener noreferrer" }, m.url)) : null;
    const details = h("details", {}, h("summary", {}, t("licenseText")), h("pre", {}, m.text));
    body.append(h("div", { class: "sp-module" }, head, link, details));
  }
  openDialog(root, t, t("modules"), body);
}
