import { h, iconButton } from "./dom";
import type { T } from "./i18n";
import type { LicenseEntry } from "./types";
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

/** `licenses` set: the help window links to the module and licence list. */
export function showHelp(root: HTMLElement, t: T, extra: ("helpSyncTex" | "helpFileUrl")[], licenses?: LicenseEntry[]) {
  const body = h("div", { html: t("helpBody") + extra.map((k) => t(k)).join("") });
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
