// UI strings. Button labels are noun phrases.
// To add a language, add a dictionary with the same keys and register it in `dictionaries`.

const ja = {
  sidebar: "サイドバーの表示切替",
  outline: "目次",
  thumbnails: "サムネイル",
  noOutline: "目次はありません",
  open: "PDFファイルを開く",
  save: "上書き保存",
  saveAs: "名前を付けて保存",
  print: "印刷",
  back: "前の位置",
  forward: "次の位置",
  pageNumber: "ページ番号",
  prevPage: "前のページ",
  nextPage: "次のページ",
  zoomIn: "拡大",
  zoomOut: "縮小",
  zoomReset: "標準の倍率",
  zoomLevel: "倍率",
  zoomAuto: "自動",
  zoomPageWidth: "ページ幅に合わせる",
  select: "選択モード",
  text: "テキスト注釈",
  marker: "マーカー",
  pen: "ペン",
  color: "注釈の色",
  previewOff: "プレビューの無効化",
  linkFrames: "リンク枠の表示切替",
  dark: "ダークモードの切替",
  find: "文字検索",
  findPlaceholder: "検索する文字",
  findPrev: "前の一致",
  findNext: "次の一致",
  findNotFound: "見つかりません",
  help: "操作方法",
  modules: "使用モジュールとライセンス",
  version: "バージョン",
  reloading: "再読み込み中",
  loading: "読み込み中",
  targetPage: "p.{page}",
  targetPos: "{pct}%",
  targetTag: "参照先のタグ",
  targetLabel: "参照先のラベル",
  targetNumber: "参照先の番号",
  targetPageFull: "参照先: {page}ページ",
  targetPosFull: "ページの上から{pct}%の位置",
  reopen: "「{name}」を開き直す",
  close: "閉じる",
  newTab: "別タブでの表示",
  newWindow: "別ウィンドウでの表示",
  jump: "本文の該当箇所へのジャンプ",
  dropHere: "PDFファイルをここにドロップ",
  emptyHint: "PDFファイルを開くか、ここにドラッグ＆ドロップしてください",
  loadError: "PDFを開けませんでした",
  saved: "保存しました",
  saveError: "保存できませんでした",
  password: "このPDFはパスワードで保護されています。パスワード:",
  licenseText: "ライセンス本文",
  printPreparing: "印刷を準備しています…",
  comment: "コメント",
  commentPlaceholder: "コメントを入力 (Ctrl+Enterで保存)",
  commentSave: "保存",
  commentCancel: "キャンセル",
  commentEdit: "編集",
  commentDelete: "削除",
  goToSource: "TeXファイルの該当箇所へ移動",
  copy: "コピー",
  findSelection: "選択した文字を検索",
  helpBody: `
<h3>ファイル</h3>
<ul>
<li>フォルダのボタン、または画面へのドラッグ＆ドロップでPDFを開きます (Ctrl+O)</li>
<li>フロッピーのボタンで上書き保存 (Ctrl+S)、ペン付きフロッピーで名前を付けて保存 (Ctrl+Shift+S)</li>
<li>印刷 (Ctrl+P) ではページだけが印刷されます</li>
</ul>
<h3>表示</h3>
<ul>
<li>拡大・縮小: Ctrl+マウスホイール、Ctrl++ / Ctrl+- 、標準の倍率は Ctrl+0</li>
<li>ホイールボタンを押したままドラッグすると表示位置を動かせます</li>
<li>前の位置・次の位置: Alt+← / Alt+→</li>
<li>ページ移動: PageUp / PageDown、Home / End</li>
<li>文字検索: Ctrl+F、次の一致は Enter / F3、前の一致は Shift+Enter</li>
<li>左端のボタンで目次・サムネイルを表示します</li>
<li>鎖のボタンでリンクを枠で囲みます (文書内のリンクは赤、Webやファイルへのリンクは緑)</li>
<li>月のボタンでダークモードを切り替えます</li>
</ul>
<h3>リンクのプレビュー</h3>
<ul>
<li>文書内のリンクにマウスを乗せると、リンク先が小窓で表示されます</li>
<li>小窓は上部のドラッグで移動、端のドラッグで大きさを変更できます。動かすと×ボタンで閉じるまで残ります</li>
</ul>
<h3>注釈</h3>
<ul>
<li>テキスト・マーカー・ペンのボタンで注釈を追加し、保存するとPDFに書き込まれます。注釈を選ぶと出る吹き出しのボタンで、コメントを付けられます</li>
<li>元に戻す: Ctrl+Z、やり直し: Ctrl+Y</li>
</ul>`,
  helpSyncTex: `<h3>TeX</h3><ul><li>Ctrl+クリック、または右クリックメニューで、TeXファイルの該当箇所へ移動します</li></ul>`,
  helpFileUrl: `<h3>file:// のPDF</h3><ul><li>パソコン内のPDFを開くには、拡張機能の設定で「ファイルの URL へのアクセスを許可する」をオンにしてください</li></ul>`,
};

type Dict = typeof ja;

const en: Dict = {
  sidebar: "Sidebar toggle",
  outline: "Outline",
  thumbnails: "Thumbnails",
  noOutline: "No outline",
  open: "Open PDF file",
  save: "Save",
  saveAs: "Save as",
  print: "Print",
  back: "Previous location",
  forward: "Next location",
  pageNumber: "Page number",
  prevPage: "Previous page",
  nextPage: "Next page",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  zoomReset: "Default zoom",
  zoomLevel: "Zoom level",
  zoomAuto: "Automatic",
  zoomPageWidth: "Page width",
  select: "Selection mode",
  text: "Text annotation",
  marker: "Highlighter",
  pen: "Pen",
  color: "Annotation color",
  previewOff: "Link previews off",
  linkFrames: "Link frames toggle",
  dark: "Dark mode toggle",
  find: "Text search",
  findPlaceholder: "Search text",
  findPrev: "Previous match",
  findNext: "Next match",
  findNotFound: "Not found",
  help: "How to use",
  modules: "Modules and licenses",
  version: "version",
  reloading: "Reloading",
  loading: "Loading",
  targetPage: "p. {page}",
  targetPos: "{pct}%",
  targetTag: "Target tag",
  targetLabel: "Target label",
  targetNumber: "Target number",
  targetPageFull: "Target: page {page}",
  targetPosFull: "{pct}% down the page",
  reopen: "Reopen \"{name}\"",
  close: "Close",
  newTab: "View in new tab",
  newWindow: "View in new window",
  jump: "Jump to location in document",
  dropHere: "Drop a PDF file here",
  emptyHint: "Open a PDF file, or drag and drop it here",
  loadError: "Could not open the PDF",
  saved: "Saved",
  saveError: "Could not save",
  password: "This PDF is password protected. Password:",
  licenseText: "License text",
  printPreparing: "Preparing to print…",
  comment: "Comment",
  commentPlaceholder: "Write a comment (Ctrl+Enter to save)",
  commentSave: "Save",
  commentCancel: "Cancel",
  commentEdit: "Edit",
  commentDelete: "Delete",
  goToSource: "Go to location in TeX file",
  copy: "Copy",
  findSelection: "Find selected text",
  helpBody: `
<h3>File</h3>
<ul>
<li>Open a PDF with the folder button or by dragging it onto the window (Ctrl+O)</li>
<li>Save with the floppy button (Ctrl+S), save as with the floppy-and-pen button (Ctrl+Shift+S)</li>
<li>Print (Ctrl+P) prints only the pages</li>
</ul>
<h3>View</h3>
<ul>
<li>Zoom: Ctrl+mouse wheel, Ctrl++ / Ctrl+-, default zoom with Ctrl+0</li>
<li>Hold the wheel button and drag to pan</li>
<li>Previous / next location: Alt+← / Alt+→</li>
<li>Pages: PageUp / PageDown, Home / End</li>
<li>Search: Ctrl+F, next match Enter / F3, previous match Shift+Enter</li>
<li>The leftmost button shows the outline and thumbnails</li>
<li>The chain button frames links (red for links within the document, green for web and file links)</li>
<li>The moon button toggles dark mode</li>
</ul>
<h3>Link preview</h3>
<ul>
<li>Hover a link within the document to see its target in a small window</li>
<li>Drag the top of the window to move it and its edges to resize it. Once moved, it stays until you close it with ×</li>
</ul>
<h3>Annotations</h3>
<ul>
<li>Add text, highlights and pen strokes; saving writes them into the PDF. Select an annotation and use its speech-bubble button to attach a comment</li>
<li>Undo: Ctrl+Z, redo: Ctrl+Y</li>
</ul>`,
  helpSyncTex: `<h3>TeX</h3><ul><li>Ctrl+click, or use the context menu, to go to the location in the TeX file</li></ul>`,
  helpFileUrl: `<h3>file:// PDFs</h3><ul><li>To open PDFs on your computer, turn on "Allow access to file URLs" in the extension's settings</li></ul>`,
};

const dictionaries: Record<string, Dict> = { ja, en };

export type I18nKey = keyof Dict;
export type T = (key: I18nKey) => string;

export function createTranslator(locale?: string): T {
  const lang = (locale || (typeof navigator !== "undefined" ? navigator.language : "en") || "en")
    .toLowerCase()
    .split("-")[0];
  const dict = dictionaries[lang] ?? en;
  return (key) => dict[key] ?? en[key] ?? key;
}
