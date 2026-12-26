import * as vscode from "vscode";
import { parseAux, type TexLabel } from "./tex-labels";
import { parseSyncTex, forwardSearch, reverseSearch, type SyncData } from "./synctex";

const VIEW_TYPE = "sanshopdf.viewer";

interface Location {
  page: number;
  left?: number;
  top?: number;
  scale?: number;
  scaleValue?: string;
  spread?: string;
  rotation?: number;
}

/** Zoom and size of the reference preview and the reader's position, per document fingerprint (see core preview-memory). */
type PreviewPrefs = { scale?: number; width?: number; height?: number; view?: Location };
const PREFS_KEY = "previewPrefs";
const PREFS_KEEP = 50;

class PdfDocument implements vscode.CustomDocument {
  constructor(readonly uri: vscode.Uri) {}
  dispose() {}
}

class Preview {
  private ready = false;
  private reloadTimer: ReturnType<typeof setTimeout> | undefined;
  private watcher: vscode.FileSystemWatcher;
  private disposables: vscode.Disposable[] = [];

  constructor(
    private readonly provider: PdfEditorProvider,
    readonly uri: vscode.Uri,
    readonly panel: vscode.WebviewPanel,
    private readonly initialLocation: Location | undefined,
  ) {
    const dir = vscode.Uri.joinPath(uri, "..");
    const name = uri.path.split("/").pop()!;
    this.watcher = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(dir, name));
    this.disposables.push(
      this.watcher,
      this.watcher.onDidChange(() => this.scheduleReload()),
      this.watcher.onDidCreate(() => this.scheduleReload()),
      panel.webview.onDidReceiveMessage((m) => this.onMessage(m)),
      panel.onDidChangeViewState((e) => {
        if (e.webviewPanel.active) provider.touch(this);
      }),
      panel.onDidDispose(() => this.dispose()),
    );
  }

  post(msg: unknown) {
    return this.panel.webview.postMessage(msg);
  }

  private async read(): Promise<Uint8Array> {
    return vscode.workspace.fs.readFile(this.uri);
  }

  private async load(type: "load" | "reload", location?: Location) {
    let data = await this.read();
    // A TeX run may still be writing the file; wait until it looks complete.
    for (let i = 0; i < 10 && !looksComplete(data); i++) {
      await new Promise((r) => setTimeout(r, 300));
      data = await this.read();
    }
    const name = this.uri.path.split("/").pop() || "document.pdf";
    const forward = type === "load" ? this.provider.takePendingForward(this.uri) : undefined;
    // readFile may return a Node Buffer, which reaches the webview as { type, data: [...] };
    // a plain Uint8Array copy is passed through as binary.
    const labels = await readLabels(this.uri);
    await this.post({ type, data: new Uint8Array(data), name, location, labels, previewPrefs: this.provider.previewPrefs() });
    // Opened for a jump from a .tex file: show that place once the document is in.
    if (forward) await this.post({ type: "forward", ...forward });
  }

  private scheduleReload() {
    if (!this.ready) return;
    // Show the busy mark at once; a TeX run may take a while to finish writing.
    void this.post({ type: "busy" });
    clearTimeout(this.reloadTimer);
    this.reloadTimer = setTimeout(() => {
      this.provider.invalidateSyncTex(this.uri);
      void this.load("reload");
    }, 400);
  }

  private async onMessage(m: any) {
    switch (m?.type) {
      case "ready":
        this.ready = true;
        await this.load("load", this.initialLocation);
        break;
      case "openView":
        await this.provider.openBeside(this.uri, m.location);
        break;
      case "previewPrefs":
        await this.provider.setPreviewPrefs(this, m.key, m.prefs);
        break;
      case "position":
        await this.provider.reverse(this.uri, m.page, m.x, m.y);
        break;
    }
  }

  dispose() {
    clearTimeout(this.reloadTimer);
    this.provider.remove(this);
    for (const d of this.disposables) d.dispose();
    this.disposables = [];
  }
}

/**
 * \label names and numbers for the PDF's destinations, from the .aux file of the same name and the
 * files it inputs. Empty when there is no .aux or it cannot be read.
 */
async function readLabels(pdf: vscode.Uri): Promise<Record<string, TexLabel>> {
  const labels: Record<string, TexLabel> = {};
  const dir = vscode.Uri.joinPath(pdf, "..");
  const seen = new Set<string>();
  const visit = async (uri: vscode.Uri, depth: number) => {
    if (depth > 4 || seen.has(uri.toString()) || seen.size > 200) return;
    seen.add(uri.toString());
    let text: string;
    try {
      text = new TextDecoder("utf-8").decode(await vscode.workspace.fs.readFile(uri));
    } catch {
      return;
    }
    const found = parseAux(text);
    for (const [anchor, label] of Object.entries(found.labels)) if (!(anchor in labels)) labels[anchor] = label;
    for (const input of found.inputs) {
      if (/^(\/|[A-Za-z]:)/.test(input) || input.includes("..")) continue;
      await visit(vscode.Uri.joinPath(dir, input), depth + 1);
    }
  };
  try {
    await visit(pdf.with({ path: pdf.path.replace(/\.pdf$/i, "") + ".aux" }), 0);
  } catch {
    // Labels are extra information; the PDF shows without them.
  }
  return labels;
}

function looksComplete(data: Uint8Array) {
  if (data.length < 8) return false;
  const tail = new TextDecoder("latin1").decode(data.subarray(Math.max(0, data.length - 1024)));
  return tail.includes("%%EOF");
}

class PdfEditorProvider implements vscode.CustomReadonlyEditorProvider<PdfDocument> {
  private previews = new Set<Preview>();
  private pendingLocations = new Map<string, Location>();
  private pendingForwards = new Map<string, { page: number; x: number; y: number }>();
  private syncCache = new Map<string, { mtime: number; data: SyncData }>();

  constructor(private readonly context: vscode.ExtensionContext) {}

  openCustomDocument(uri: vscode.Uri) {
    return new PdfDocument(uri);
  }

  resolveCustomEditor(document: PdfDocument, panel: vscode.WebviewPanel) {
    const media = vscode.Uri.joinPath(this.context.extensionUri, "build");
    panel.webview.options = { enableScripts: true, localResourceRoots: [media] };
    panel.webview.html = this.html(panel.webview, media);
    const key = document.uri.toString();
    const location = this.pendingLocations.get(key);
    this.pendingLocations.delete(key);
    const preview = new Preview(this, document.uri, panel, location);
    this.previews.add(preview);
    // Newest first only if it is in front; otherwise it goes behind the viewers already used.
    if (panel.active) this.touch(preview);
    else this.recent.unshift(preview);
  }

  previewPrefs(): Record<string, PreviewPrefs & { time: number }> {
    return this.context.globalState.get(PREFS_KEY) ?? {};
  }

  /** Keep what one viewer's preview was given and pass it on to the other viewers. */
  async setPreviewPrefs(from: Preview, key: string, prefs: PreviewPrefs) {
    if (typeof key !== "string" || !key) return;
    let all = { ...this.previewPrefs(), [key]: { ...prefs, time: Date.now() } };
    const keys = Object.keys(all);
    if (keys.length > PREFS_KEEP) {
      keys.sort((a, b) => all[b].time - all[a].time);
      all = Object.fromEntries(keys.slice(0, PREFS_KEEP).map((k) => [k, all[k]]));
    }
    await this.context.globalState.update(PREFS_KEY, all);
    for (const p of this.previews) if (p !== from) void p.post({ type: "previewPrefs", key, prefs });
  }

  remove(p: Preview) {
    this.previews.delete(p);
    this.recent = this.recent.filter((x) => x !== p);
  }

  /** Viewers in the order they were last active; the last one is the most recent. */
  private recent: Preview[] = [];

  touch(p: Preview) {
    this.recent = this.recent.filter((x) => x !== p);
    this.recent.push(p);
  }

  get lastActive(): Preview | undefined {
    return this.recent[this.recent.length - 1];
  }

  private html(webview: vscode.Webview, media: vscode.Uri) {
    const uri = (p: string) => webview.asWebviewUri(vscode.Uri.joinPath(media, p)).toString();
    const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
    const csp = [
      "default-src 'none'",
      `img-src ${webview.cspSource} data: blob:`,
      `style-src ${webview.cspSource} 'unsafe-inline'`,
      `font-src ${webview.cspSource} data: blob:`,
      `script-src 'nonce-${nonce}' 'wasm-unsafe-eval'`,
      `worker-src blob:`,
      `connect-src ${webview.cspSource} data: blob:`,
    ].join("; ");
    const config = {
      locale: vscode.env.language,
      base: uri("pdfjs/"),
      ctrlClick: true,
    };
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<link rel="stylesheet" href="${uri("webview.css")}">
<style>html,body{margin:0;padding:0;height:100%;overflow:hidden}#app{height:100vh}</style>
</head>
<body>
<div id="app" data-config="${escapeAttr(JSON.stringify(config))}"></div>
<script type="module" nonce="${nonce}" src="${uri("webview.js")}"></script>
</body>
</html>`;
  }

  async openBeside(uri: vscode.Uri, location: Location) {
    this.pendingLocations.set(uri.toString(), location);
    await vscode.commands.executeCommand("vscode.openWith", uri, VIEW_TYPE, {
      viewColumn: vscode.ViewColumn.Beside,
      preview: false,
    });
  }

  takePendingForward(uri: vscode.Uri) {
    const hit = this.pendingForwards.get(uri.toString());
    this.pendingForwards.delete(uri.toString());
    return hit;
  }

  invalidateSyncTex(pdf: vscode.Uri) {
    this.syncCache.delete(pdf.toString());
  }

  private async syncTex(pdf: vscode.Uri): Promise<SyncData | null> {
    const base = pdf.path.replace(/\.pdf$/i, "");
    for (const ext of [".synctex.gz", ".synctex"]) {
      const file = pdf.with({ path: base + ext });
      let stat: vscode.FileStat;
      try {
        stat = await vscode.workspace.fs.stat(file);
      } catch {
        continue;
      }
      const key = pdf.toString();
      const hit = this.syncCache.get(key);
      if (hit && hit.mtime === stat.mtime) return hit.data;
      let bytes = await vscode.workspace.fs.readFile(file);
      if (ext === ".synctex.gz") bytes = await gunzip(bytes);
      const dir = vscode.Uri.joinPath(file, "..").fsPath;
      const data = parseSyncTex(new TextDecoder().decode(bytes), dir);
      this.syncCache.set(key, { mtime: stat.mtime, data });
      return data;
    }
    return null;
  }

  async reverse(pdf: vscode.Uri, page: number, x: number, y: number) {
    const data = await this.syncTex(pdf);
    if (!data) {
      void vscode.window.showWarningMessage(vscode.l10n.t("No SyncTeX file was found for {0}.", pdf.path.split("/").pop()!));
      return;
    }
    const hit = reverseSearch(data, page, x, y);
    if (!hit) return;
    const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(hit.file));
    const line = Math.max(0, Math.min(doc.lineCount - 1, hit.line - 1));
    const pos = new vscode.Position(line, 0);
    const existing = vscode.window.visibleTextEditors.find((e) => e.document.uri.toString() === doc.uri.toString());
    const editor = await vscode.window.showTextDocument(doc, {
      viewColumn: existing?.viewColumn ?? vscode.ViewColumn.One,
      selection: new vscode.Range(pos, pos),
    });
    editor.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
  }

  /**
   * .tex -> PDF. Uses the most recently active SanshoPDF viewer; only when none is open,
   * opens the document's PDF beside the editor.
   */
  async forward(editor: vscode.TextEditor) {
    const preview = this.lastActive;
    const pdf = preview?.uri ?? (await pdfForTex(editor.document));
    if (!pdf) {
      void vscode.window.showInformationMessage(vscode.l10n.t("Open the PDF with SanshoPDF first."));
      return;
    }
    const data = await this.syncTex(pdf);
    if (!data) {
      void vscode.window.showWarningMessage(vscode.l10n.t("No SyncTeX file was found for {0}.", pdf.path.split("/").pop()!));
      return;
    }
    const hit = forwardSearch(data, editor.document.uri.fsPath, editor.selection.active.line + 1);
    if (!hit) {
      void vscode.window.showInformationMessage(vscode.l10n.t("This line was not found in the PDF."));
      return;
    }
    if (preview) {
      // Reveal the viewer where it is. Without a column VS Code shows the document in the
      // active group (the .tex editor's), which opens a second viewer there.
      preview.panel.reveal(preview.panel.viewColumn, true);
      await preview.post({ type: "forward", ...hit });
      return;
    }
    this.pendingForwards.set(pdf.toString(), hit);
    await vscode.commands.executeCommand("vscode.openWith", pdf, VIEW_TYPE, {
      viewColumn: vscode.ViewColumn.Beside,
      preserveFocus: true,
      preview: false,
    });
  }
}

/** The PDF a .tex file builds: its "% !TEX root" file's, or the one with the same name. */
async function pdfForTex(doc: vscode.TextDocument): Promise<vscode.Uri | null> {
  let tex = doc.uri;
  const head = doc.getText(new vscode.Range(0, 0, Math.min(doc.lineCount, 20), 0));
  const root = /^\s*%\s*!\s*TeX\s+root\s*=\s*(.+?)\s*$/im.exec(head);
  if (root) tex = vscode.Uri.joinPath(tex, "..", root[1]);
  const pdf = tex.with({ path: tex.path.replace(/\.tex$/i, "") + ".pdf" });
  try {
    await vscode.workspace.fs.stat(pdf);
    return pdf;
  } catch {
    return null;
  }
}

async function gunzip(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function escapeAttr(s: string) {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

export function activate(context: vscode.ExtensionContext) {
  const provider = new PdfEditorProvider(context);
  context.subscriptions.push(
    vscode.window.registerCustomEditorProvider(VIEW_TYPE, provider, {
      webviewOptions: { retainContextWhenHidden: true },
      supportsMultipleEditorsPerDocument: true,
    }),
    vscode.commands.registerTextEditorCommand("sanshopdf.syncToPdf", (editor) => provider.forward(editor)),
  );
}

export function deactivate() {}
