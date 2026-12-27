<p align="center">
  <img src="icon/icon.svg" width="112" alt="">
</p>

<h1 align="center">SanshoPDF</h1>

<p align="center">
  参照先をプレビューしながら読める PDF ビューア
</p>

<p align="center">
  <a href="README.md">English</a> | <b>日本語</b>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2b7a4b" alt="License: MIT"></a>
  <a href="https://chromewebstore.google.com/detail/sanshopdf/ciladjcfhnkocgkcnigdeopokljcipbb"><img src="https://img.shields.io/badge/Chrome%20%2F%20Edge-128%2B-4285F4?logo=googlechrome&logoColor=white" alt="Chrome / Edge 128+"></a>
  <a href="https://addons.mozilla.org/firefox/addon/sanshopdf/"><img src="https://img.shields.io/badge/Firefox-145%2B-FF7139?logo=firefoxbrowser&logoColor=white" alt="Firefox 145+"></a>
  <a href="https://marketplace.visualstudio.com/items?itemName=ts511kev.sanshopdf-vscode"><img src="https://img.shields.io/badge/VS%20Code-1.95%2B-007ACC" alt="VS Code 1.95+"></a>
  <img src="https://img.shields.io/badge/LaTeX-SyncTeX-008080?logo=latex&logoColor=white" alt="LaTeX SyncTeX">
</p>

<p align="center">
  <a href="https://ts511kev.github.io/sanshopdf/"><b>ブラウザで試す</b></a>
  ·
  <a href="https://github.com/ts511kev/sanshopdf/releases/latest"><b>ダウンロード</b></a>
  ·
  <a href="#インストール">インストール</a>
  ·
  <a href="#機能">機能</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/preview-dark.gif">
    <img src="docs/images/preview-light.gif" width="860" alt="図や表への参照にマウスを乗せると、その図や表が小窓に表示される">
  </picture>
</p>

参照リンクをプレビューしながら読むためのPDFビューア。文書内のリンクにマウスオーバーすると、参照先（図・式・文献など）を小窓でプレビューする。
本当に自分の都合に合わせたツールであり、生成AIを活用して作っている。

現時点で、次の5つの方式で提供中。

| 形 | 使い方 |
| --- | --- |
| 単一HTML | ファイル1つをブラウザで開くだけ。インストール不要・オフライン動作 |
| Windows版アプリ | PDFファイルをSanshoPDFに関連付けて、ダブルクリックで開きたい人向け。プログラム（exe）1つだけで、インストール不要・オフライン動作 |
| Chromium版ブラウザ拡張（Chrome / Edge） | ブラウザで開いたPDFをSanshoPDFで表示。[Chrome ウェブストア](https://chromewebstore.google.com/detail/sanshopdf/ciladjcfhnkocgkcnigdeopokljcipbb) で公開中 |
| Firefox版ブラウザ拡張 | ブラウザで開いたPDFをSanshoPDFで表示。[Firefox Add-ons](https://addons.mozilla.org/firefox/addon/sanshopdf/) で公開中 |
| VSCode拡張 | VSCodeでのPDF表示に対応。LaTeXのSyncTeXに対応。[VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=ts511kev.sanshopdf-vscode) で公開中 |

配布物は [Releases](https://github.com/ts511kev/sanshopdf/releases) からダウンロードできる。

## 機能

- **リンクプレビュー**
  基本的な機能。文書内リンクにマウスを乗せると、リンク先を小窓で表示する。
  小窓はドラッグで移動・大きさ変更ができ、動かすかピンのボタンで固定すると、自動で消えなくなる。
  小窓の中のリンクからも、次の小窓を開ける。
  小窓からは、本文の該当箇所へのジャンプ、別タブや別ウィンドウ。
  ツールバーのボタンで、プレビューを出さないようにもできる。
- **読んでいた位置の記憶**
  同じPDFを開き直すと、前回の位置から始まる。
- **見開き表示**
  2ページを左右に並べて表示する。最初のページ（表紙）だけを1ページにもできる。
- **ページの回転**
  表示を90度ずつ回す。横向きの表やスキャンしたPDFに。
- **リンク枠**
リンクを枠で囲む。一般的なビューアにもよくある機能。
- **ダークモード**
雑に色を反転して色調をいじるだけ。
- **LaTeX `animate` パッケージ対応**
LaTeXのanimateパッケージで作成した動画を表示できる。本ツールの趣旨と全く関係ないが、趣味で追加。
- **SyncTeX**：.texファイルとPDFファイルの対応箇所間で互いに移動可能。

操作方法とショートカットの一覧は、「？」ボタンから参照可。

## 必要なもの

- Windows版アプリ: 64ビット版の Windows 11。Windows 10 でも [WebView2 ランタイム](https://developer.microsoft.com/microsoft-edge/webview2/) があれば動く見込みだが、未確認
- Chromium版ブラウザ拡張: Chrome / Edge 128 以降
- Firefox版ブラウザ拡張: Firefox 145 以降
- VSCode拡張: VS Code 1.95 以降

## インストール

### 単一HTML

Releases の `SanshoPDF-<版>.html` をブラウザで開くだけ。

### Windows版アプリ

PDFファイルをSanshoPDFに関連付けて、エクスプローラーからダブルクリックで開きたい人向け。Web上のPDFを読むなら、ブラウザ拡張を使う。

1. Releases の `SanshoPDF-windows-<版>.zip` を展開し、`SanshoPDF.exe` を消さない場所に置く。インストールは不要。
2. PDFファイルを関連付ける。PDFを右クリックし、「プログラムから開く」→「別のプログラムを選択」で、PC内の `SanshoPDF.exe` を選び、「常に使う」を押す。以後、PDFをダブルクリックするとSanshoPDFで開く。まず試すだけなら「一度だけ」を押す。

デジタル署名を付けていないため、初めて起動するときに「Windows によって PC が保護されました」と表示されることがある。このリポジトリの Releases からダウンロードしたものであれば、「詳細情報」→「実行」で起動できる。

更新するときは、SanshoPDF のウィンドウをすべて閉じ、同じ場所の `SanshoPDF.exe` を新しいものに置き換える。削除するときは、このファイルと、設定を保存しているフォルダ `%LOCALAPPDATA%\SanshoPDF` を消す。

### Chromium版ブラウザ拡張

#### Chrome

1. [Chrome ウェブストア](https://chromewebstore.google.com/detail/sanshopdf/ciladjcfhnkocgkcnigdeopokljcipbb) を Chrome で開き、「Chrome に追加」を押す。
2. パソコン内のPDF（`file://`）を開くには、`chrome://extensions` で SanshoPDF の「詳細」を開き、「ファイルの URL へのアクセスを許可する」をオンにする。
3. ツールバーのパズルのアイコン（拡張機能）から SanshoPDF をピン留めしておくと、ボタンをすぐ押せる。

#### Edge

1. [Chrome ウェブストア](https://chromewebstore.google.com/detail/sanshopdf/ciladjcfhnkocgkcnigdeopokljcipbb) を Edge で開く。ページの上部に、他のストアからの拡張機能を許可するかを尋ねる表示が出たら許可し、追加のボタンを押す。
2. パソコン内のPDF（`file://`）を開くには、`edge://extensions` で SanshoPDF の「詳細」を開き、「ファイルの URL へのアクセスを許可する」をオンにする。
3. ツールバーのパズルのアイコン（拡張機能）で、SanshoPDF の「ツールバーに表示」をオンにしておくと、ボタンをすぐ押せる。

#### Releases からのインストール

ストアにまだない版を使うときは、Releases の `SanshoPDF-chromium-<版>.zip` を、どこでもいいが消さない場所に展開する。`chrome://extensions` または `edge://extensions` で「デベロッパー モード」（Edge では「開発者モード」）をオンにし、「パッケージ化されていない拡張機能を読み込む」（Edge では「展開して読み込み」）から、そのフォルダを選択する。二重にならないように、ストア版は先に削除しておく。

#### 使い方（共通）

ツールバーの SanshoPDF のボタンから、ブラウザ標準のビューアと SanshoPDF を切り替え可能。
同じメニューの「空のビューアを開く」から、PDFを開いていない SanshoPDF を新しいタブ・新しいウィンドウ・このウィンドウ（今のタブ）で開ける。ビューアの選択に関係なく、開くのは SanshoPDF である。

### Firefox版ブラウザ拡張

1. [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/sanshopdf/) を Firefox で開き、「Firefox へ追加」を押す。
2. ツールバーのパズルのアイコン（拡張機能）から SanshoPDF をピン留めしておくと、ボタンをすぐ押せる。
3. SanshoPDF のメニューに「すべてのWebサイトへのアクセスを許可してください」と出たときは、「アクセスを許可」を押す。

使い方は Chromium版と同じ。ただし Firefoxでは拡張機能がパソコン内のファイルを読めないため、パソコン内のPDF（`file://`）は Firefox標準のビューアで開く。SanshoPDFで読みたいときは、SanshoPDFの「開く」ボタンを使うか、ファイルをビューアにドラッグする。

注釈を付けたPDFは「名前を付けて保存」で保存する。初めて保存するときに、ダウンロードの許可を求められる。許可すると、保存先とファイル名を選ぶ画面が出る。Firefoxでは開いているファイルに直接書き込めないため、上書きするときは、この画面で元のファイルを選ぶ。

### VSCode拡張のインストール

[VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=ts511kev.sanshopdf-vscode) からインストールする。VS Codeの拡張機能ビューで「SanshoPDF」を検索してもよい。

## ビルド
Node.jsが必要。

```powershell
npm install
```

ビルド（配布物は `release/<版>/` にできる）:
```powershell
npm run build
```

Windows版アプリは、64ビット版の Windows でだけビルドされる。このとき nuget.org から WebView2 SDK をダウンロードする。

## 使用している外部モジュール

| モジュール | ライセンス |
| --- | --- |
| [PDF.js](https://mozilla.github.io/pdf.js/)（pdfjs-dist） | Apache-2.0 |
| [Adobe CMaps](https://github.com/adobe-type-tools/cmap-resources)（PDF.js 同梱） | BSD-3-Clause |
| [Foxit 標準フォント](https://pdfium.googlesource.com/pdfium/)（PDF.js 同梱） | BSD-3-Clause |
| [OpenJPEG](https://github.com/uclouvain/openjpeg)（PDF.js 同梱） | BSD-2-Clause |
| [PDFium の JBIG2 デコーダ](https://pdfium.googlesource.com/pdfium/)（PDF.js 同梱） | BSD-3-Clause, Apache-2.0 |
| [qcms](https://github.com/FirefoxGraphics/qcms)（PDF.js 同梱） | MIT |
| CGATS001Compat ICC プロファイル（PDF.js 同梱） | CC0-1.0 |
| [WebView2 SDK](https://developer.microsoft.com/microsoft-edge/webview2/)（Windows版アプリ） | BSD-3-Clause |
| [esbuild](https://esbuild.github.io/)（開発時のみ） | MIT |
| [TypeScript](https://www.typescriptlang.org/)（開発時のみ） | Apache-2.0 |
| [@vscode/vsce](https://github.com/microsoft/vscode-vsce)（開発時のみ） | MIT |
| [@types/vscode](https://github.com/DefinitelyTyped/DefinitelyTyped)（開発時のみ） | MIT |

## 不具合と脆弱性の報告

不具合の報告や要望は [Issues](https://github.com/ts511kev/sanshopdf/issues) へお願いいたします。安全上の問題は Issues にはお書きにならず、[セキュリティポリシー](SECURITY.md#日本語)にある非公開の方法で報告していただくよう、お願いいたします。

## ライセンス

[MIT License](LICENSE)

