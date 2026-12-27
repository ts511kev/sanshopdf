# SanshoPDF

*日本語の説明は、英語の説明の後にあります。*

A PDF viewer that previews references as you read. Open a PDF in VS Code and hover over a link inside the document to see its target (figure, equation, table, theorem, citation and so on) in a small window. It also supports LaTeX SyncTeX.

![Hovering over references to a figure and a table shows each of them in a small window](https://raw.githubusercontent.com/ts511kev/sanshopdf/main/docs/images/vscode-link-preview.gif)

## Features

- **Link previews**: shows the target of a link in a small window. You can move, resize, zoom and pin the window, jump to the target in the document, or open it in a new tab. Links inside the window open further previews. A toolbar button turns the previews off.
- **Reading position**: opening the same PDF again starts where you left off.
- **Target details**: the top of the window shows a type tag, the number, the label, the page and the position. Names given with `\label` are shown when the `.aux` file is next to the PDF.
- **SyncTeX**: jumps between matching places in the `.tex` file and the PDF.
- **Two-page view**: shows two pages side by side.
- **Page rotation**: turns the view in steps of 90 degrees.
- **Link frames**: draws a frame around each link.
- **Dark mode**: shows the PDF in inverted colors.
- **Text search, and playback of animations made with the LaTeX `animate` package**

The interface is available in English and Japanese, and follows the display language of VS Code.

## How to use

Open a `.pdf` file, and it is shown in SanshoPDF. To use another viewer, right-click the tab and choose "Reopen Editor With...".

The "?" button in the viewer lists all controls and shortcuts.

### SyncTeX

A `.synctex.gz` or `.synctex` file is needed next to the PDF. Compile your LaTeX document with `-synctex=1` to create it.

| Direction | How |
| --- | --- |
| `.tex` → PDF | "SanshoPDF: Go to location in PDF" in the context menu, or `Ctrl+Alt+J` (`Cmd+Alt+J` on Mac) |
| PDF → `.tex` | `Ctrl` + click on the PDF, or use the context menu |

![Ctrl + click in the PDF goes to the line in the .tex file, and the context menu of the .tex file goes to the place in the PDF](https://raw.githubusercontent.com/ts511kev/sanshopdf/main/docs/images/vscode-synctex.gif)

## Requirements

VS Code 1.95 or later

## Links

- [GitHub repository](https://github.com/ts511kev/sanshopdf): source code and the browser editions (single HTML file, Chrome / Edge, Firefox)
- [Bug reports and requests](https://github.com/ts511kev/sanshopdf/issues)

## License

MIT License. Third-party modules and their licenses are listed in the help window.

---

## 日本語

参照先をプレビューしながら読める PDF ビューア。VS Code の中で PDF を開き、文書内のリンクにマウスを乗せると、参照先（図・式・表・定理・文献など）を小窓で表示する。LaTeX の SyncTeX にも対応。

![図や表への参照にマウスを乗せると、その図や表が小窓に表示される](https://raw.githubusercontent.com/ts511kev/sanshopdf/main/docs/images/vscode-link-preview.gif)

### 機能

- **リンクプレビュー**：リンク先を小窓で表示する。小窓は移動・大きさ変更・拡大縮小・固定ができ、本文の該当箇所へのジャンプや、別タブで開くこともできる。小窓の中のリンクからも、次の小窓を開ける。ツールバーのボタンで無効にもできる。
- **読んでいた位置の記憶**：同じ PDF を開き直すと、前回の位置から始まる。
- **参照先の情報**：小窓の上部に「種別タグ 番号 (ラベル)」とページ・位置を表示する。PDF と同じ場所に `.aux` があれば、`\label` の名前も表示する。
- **SyncTeX**：`.tex` と PDF の対応箇所を互いに移動する。
- **見開き表示**：2 ページを左右に並べて表示する。
- **ページの回転**：表示を 90 度ずつ回す。
- **リンク枠**：リンクを枠で囲む。
- **ダークモード**：PDF の色を反転して表示する。
- **文字検索、LaTeX `animate` パッケージの動画表示**

### 使い方

`.pdf` ファイルを開くと、SanshoPDF で表示される。別のビューアで開くときは、タブを右クリックして「エディターを再度開くアプリケーションの選択」から選ぶ。

操作方法とショートカットの一覧は、ビューアの「？」ボタンから見られる。

#### SyncTeX

PDF と同じ場所に `.synctex.gz` または `.synctex` が必要。LaTeX のコンパイル時に `-synctex=1` を付けると作られる。

| 移動 | 操作 |
| --- | --- |
| `.tex` → PDF | 右クリックメニューの「SanshoPDF: 該当箇所に移動」、または `Ctrl+Alt+J`（Mac は `Cmd+Alt+J`） |
| PDF → `.tex` | PDF 上で `Ctrl` + クリック、または右クリックメニュー |

![PDF を Ctrl + クリックすると .tex の行へ、.tex の右クリックメニューから PDF の該当箇所へ移動する](https://raw.githubusercontent.com/ts511kev/sanshopdf/main/docs/images/vscode-synctex.gif)

### 必要なもの

VS Code 1.95 以降

### リンク

- [GitHub リポジトリ](https://github.com/ts511kev/sanshopdf)：ソースコードと、ブラウザ版（単一 HTML、Chrome / Edge、Firefox）
- [不具合の報告・要望](https://github.com/ts511kev/sanshopdf/issues)

### ライセンス

MIT Licence。外部モジュールとそのライセンスはヘルプボタン内で閲覧可。
