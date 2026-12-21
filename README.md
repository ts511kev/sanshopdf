<p align="center">
  <img src="icon/icon.svg" width="112" alt="">
</p>

<h1 align="center">SanshoPDF</h1>

<p align="center">
  参照先を小窓でのぞきながら読む PDF ビューア
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2b7a4b" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/Chrome%20%2F%20Edge-128%2B-4285F4?logo=googlechrome&logoColor=white" alt="Chrome / Edge 128+">
  <img src="https://img.shields.io/badge/Firefox-145%2B-FF7139?logo=firefoxbrowser&logoColor=white" alt="Firefox 145+">
  <img src="https://img.shields.io/badge/VS%20Code-1.95%2B-007ACC" alt="VS Code 1.95+">
  <img src="https://img.shields.io/badge/LaTeX-SyncTeX-008080?logo=latex&logoColor=white" alt="LaTeX SyncTeX">
</p>

<p align="center">
  <a href="https://github.com/ts511kev/sanshopdf/releases/latest"><b>ダウンロード</b></a>
  ·
  <a href="#インストール">インストール</a>
  ·
  <a href="#機能">機能</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/preview-dark.jpg">
    <img src="docs/images/preview-light.jpg" width="860" alt="式への参照にマウスを乗せると、式と図が小窓に表示される">
  </picture>
</p>

参照リンクをプレビューしながら読むためのPDFビューア。文書内のリンクにマウスオーバーすると、参照先（図・式・文献など）を小窓でプレビューする。
本当に自分の都合に合わせたツールであり、生成AIを活用して作っている。

現時点で、次の4つの方式で提供中。

| 形 | 使い方 | 出力 |
| --- | --- | --- |
| 単一HTML | ファイル1つをブラウザで開くだけ。インストール不要・オフライン動作 | `SanshoPDF-<版>.html`（約2.5 MB） |
| Chromium版ブラウザ拡張（Chrome / Edge） | ブラウザで開いたPDFをSanshoPDFで表示 | `SanshoPDF-chromium-<版>.zip` |
| Firefox版ブラウザ拡張 | ブラウザで開いたPDFをSanshoPDFで表示 | `SanshoPDF-firefox-<版>.zip` |
| VSCode拡張 | VSCodeでのPDF表示に対応。LaTeXのSyncTeXに対応 | `SanshoPDF-vscode-<版>.vsix` |

配布物は [Releases](https://github.com/ts511kev/sanshopdf/releases) からダウンロードできる。リポジトリの `release/<版>/`（例: `release/0.1.0/`）にも置いてある。

## 機能

- **リンクプレビュー**
  基本的な機能。文書内リンクにマウスを乗せると、リンク先を小窓で表示する。
  小窓はドラッグで移動・大きさ変更ができ、動かすと自動で消えなくなる。
  小窓からは、本文の該当箇所へのジャンプ、別タブや別ウィンドウ。
- **リンク枠**
リンクを枠で囲む。一般的なビューアにもよくある機能。
- **ダークモード**
雑に色を反転して色調をいじるだけ。
- **LaTeX `animate` パッケージ対応**
LaTeXのanimateパッケージで作成した動画を表示できる。本ツールの趣旨と全く関係ないが、趣味で追加。
- **SyncTeX**：.texファイルとPDFファイルの対応箇所間で互いに移動可能。

操作方法とショートカットの一覧は、「？」ボタンから参照可。

## 必要なもの

- Chromium版ブラウザ拡張: Chrome / Edge 128 以降
- Firefox版ブラウザ拡張: Firefox 145 以降
- VSCode拡張: VS Code 1.95 以降

## インストール

### 単一HTML

SanshoPDF-<版>.htmlをブラウザで開くだけ。

### Chromium版ブラウザ拡張

ChromeでもEdgeでも、まず `release/<版>/SanshoPDF-chromium-<版>.zip` を、どこでもいいが消さない場所に展開しておく。

#### Chrome

1. アドレスバーに `chrome://extensions` と入力して開き、右上の「デベロッパー モード」をオンにする。
2. 「パッケージ化されていない拡張機能を読み込む」を押し、展開したフォルダを選択。
3. パソコン内のPDF（`file://`）を開くには、SanshoPDF の「詳細」を開き、「ファイルの URL へのアクセスを許可する」をオンにする。
4. ツールバーのパズルのアイコン（拡張機能）から SanshoPDF をピン留めしておくと、ボタンをすぐ押せる。

#### Edge

1. アドレスバーに `edge://extensions` と入力して開き、左側の「開発者モード」をオンにする。
2. 「展開して読み込み」を押し、展開したフォルダを選択。
3. パソコン内のPDF（`file://`）を開くには、SanshoPDF の「詳細」を開き、「ファイルの URL へのアクセスを許可する」をオンにする。
4. ツールバーのパズルのアイコン（拡張機能）で、SanshoPDF の「ツールバーに表示」をオンにしておくと、ボタンをすぐ押せる。

#### 使い方（共通）

ツールバーの SanshoPDF のボタンから、ブラウザ標準のビューアと SanshoPDF を切り替え可能。
同じメニューの「空のビューアを開く」から、PDFを開いていない SanshoPDF を新しいタブ・新しいウィンドウ・このウィンドウ（今のタブ）で開ける。ビューアの選択に関係なく、開くのは SanshoPDF である。

### Firefox版ブラウザ拡張

Firefoxの通常版は、Mozillaの署名がある拡張機能しか常用として入れられない。署名はまだしていないので、今は試用として一時的に読み込む（Firefoxを終了すると外れる）。

1. アドレスバーに `about:debugging#/runtime/this-firefox` と入力して開く。
2. 「一時的なアドオンを読み込む」を押し、`release/<版>/SanshoPDF-firefox-<版>.zip` を選ぶ。
3. ツールバーのパズルのアイコン（拡張機能）から SanshoPDF をピン留めしておくと、ボタンをすぐ押せる。
4. SanshoPDF のメニューに「すべてのWebサイトへのアクセスを許可してください」と出たときは、「アクセスを許可」を押す。

使い方は Chromium版と同じ。ただし Firefoxでは拡張機能がパソコン内のファイルを読めないため、パソコン内のPDF（`file://`）は Firefox標準のビューアで開く。SanshoPDFで読みたいときは、SanshoPDFの「開く」ボタンを使うか、ファイルをビューアにドラッグする。

### VSCode拡張のインストール

`release/<版>/SanshoPDF-vscode-<版>.vsix` を、VS Codeの拡張機能ビューの「…」→「VSIX からのインストール」で入れる。

## ビルド
Node.jsが必要。

```powershell
npm install
```

一括ビルド:
```powershell
npm run build
```

個別ビルド:

| コマンド | 内容 |
| --- | --- |
| `npm run build:standalone` | 単一HTML |
| `npm run build:chromium` | Chromium版ブラウザ拡張（Chrome / Edge） |
| `npm run build:firefox` | Firefox版ブラウザ拡張 |
| `npm run build:vscode` | VS Code拡張（`.vsix` まで作成） |
| `npm run typecheck` | TypeScriptの型チェック |
| `npm run icon` | `icon/icon.svg` から各サイズのアイコンを生成 |


## フォルダ構成

```
release/<版>/    配布物（Git LFS で管理）
packages/
  core/          共通部分（ビューア本体・UI・注釈・プレビューとか）
    assets.mjs   各形に同梱するpdf.jsのデータ（CMap・フォント・wasm）とライセンス情報の一覧
    release.mjs  配布物の置き場所（release/<版>/）とzipの作成
    src/
  standalone/    単一HTML版
  chromium-ext/  Chromium版ブラウザ拡張: Chrome / Edge（Manifest V3）
  firefox-ext/   Firefox版ブラウザ拡張（Manifest V3）。画面とメッセージは chromium-ext のものを使い、マニフェストと背景処理だけ別
  vscode-ext/    VS Code拡張（カスタムエディタ + SyncTeX）
icon/            アイコン（SVG）
scripts/         アイコン生成スクリプト
```

各形は `@sanshopdf/core` を使い、ファイルの読み書きやリソースの読み込みなど、環境ごとに違う部分だけをそれぞれで実装している。同梱するデータを減らしたり増やしたりするときは、`packages/core/assets.mjs` を変えるとすべての形に反映される。

## 使用している外部モジュール

| モジュール | ライセンス |
| --- | --- |
| [PDF.js](https://mozilla.github.io/pdf.js/)（pdfjs-dist） | Apache-2.0 |
| [Adobe CMaps](https://github.com/adobe-type-tools/cmap-resources)（PDF.js 同梱） | BSD-3-Clause |
| [Foxit 標準フォント](https://pdfium.googlesource.com/pdfium/)（PDF.js 同梱） | BSD-3-Clause |
| [OpenJPEG](https://github.com/uclouvain/openjpeg)（PDF.js 同梱） | BSD-2-Clause |
| [PDFium の JBIG2 デコーダ](https://pdfium.googlesource.com/pdfium/)（PDF.js 同梱） | BSD-3-Clause |
| [qcms](https://github.com/FirefoxGraphics/qcms)（PDF.js 同梱） | MIT |
| CGATS001Compat ICC プロファイル（PDF.js 同梱） | CC0-1.0 |
| [esbuild](https://esbuild.github.io/)（開発時のみ） | MIT |
| [TypeScript](https://www.typescriptlang.org/)（開発時のみ） | Apache-2.0 |
| [@vscode/vsce](https://github.com/microsoft/vscode-vsce)（開発時のみ） | MIT |
| [@types/vscode](https://github.com/DefinitelyTyped/DefinitelyTyped)（開発時のみ） | MIT |

## ライセンス

[MIT License](LICENSE)

