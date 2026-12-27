# プライバシーポリシー / Privacy Policy

最終更新 / Last updated: 2026-12-27

[English](#english)

## 日本語

SanshoPDF（ブラウザ拡張、VS Code 拡張、Windows 版アプリ、単一 HTML 版）は、利用者の情報を開発者や第三者に送信しません。利用状況の計測や広告もありません。

### 扱う情報

PDF を表示するために、次の情報を利用者の端末の中だけで扱います。

- **開いた PDF の内容とアドレス**：PDF を表示するために読み込みます。
- **ページのアドレスと応答の種類（ブラウザ拡張のみ）**：開いたページが PDF かどうかを見分けるために使います。PDF 以外のページの内容は読み取らず、アドレスも保存しません。

### 端末に保存する情報

| 情報 | 目的 | 保存期間 |
| --- | --- | --- |
| 選んだビューア（ブラウザ拡張） | 次回も同じビューアで開く | 拡張を削除するまで |
| 小窓の倍率と大きさ、最後に見ていた位置と倍率、PDF を見分ける値 | 同じ PDF で同じ表示にし、続きから開く | 新しい 50 件まで |
| 開いていた PDF（ファイルへの参照または内容の写し）と表示位置（ブラウザ拡張、Windows 版アプリ、単一 HTML 版） | 再読み込みしたときに開き直す | 新しい 8 件まで |
| PDF を表示しているタブのアドレス（ブラウザ拡張） | ビューアを切り替えたときに開き直す | タブかブラウザを閉じるまで |

これらは、拡張の削除や、ブラウザのサイトデータの消去で消せます。Windows 版アプリでは、ウィンドウの大きさも保存します。保存先のフォルダ `%LOCALAPPDATA%\SanshoPDF` を削除すると、すべて消えます。

### 通信

ブラウザ拡張は、利用者が開いた PDF を、その PDF があるサイトから読み込みます。このとき、ブラウザで普通に開く場合と同じように、そのサイトの Cookie が送られます。それ以外の通信は行いません。

Windows 版アプリは、表示に Microsoft Edge WebView2 ランタイムを使います。SanshoPDF は、アドレスの確認（SmartScreen）と異常終了の報告を Microsoft に送らない設定にしています。ランタイム自体の更新や診断データの扱いは、Microsoft と Windows の設定に従います。

[デモページ](https://ts511kev.github.io/sanshopdf/)は GitHub Pages に置いており、GitHub がアクセス元の IP アドレスなどを記録することがあります。デモページで開いた PDF は送信されません。

### 問い合わせ

[GitHub の Issues](https://github.com/ts511kev/sanshopdf/issues) へお願いします。

## English

SanshoPDF (browser extensions, VS Code extension, Windows program and single-file HTML edition) does not send user information to the developer or to any third party. It has no analytics and no advertising.

### Information handled

To show PDFs, SanshoPDF handles the following on the user's device only:

- **Content and address of the PDFs opened**: loaded in order to show them.
- **Page addresses and response types (browser extensions only)**: used to tell whether an opened page is a PDF. The content of other pages is not read, and their addresses are not stored.

### Information stored on the device

| Information | Purpose | Kept |
| --- | --- | --- |
| Selected viewer (browser extensions) | Use the same viewer next time | Until the extension is removed |
| Zoom and size of the preview window, last position and zoom in the PDF, with a value identifying the PDF | Same view for the same PDF, starting where it was left | Latest 50 |
| The open PDF (a reference to the file or a copy of its content) and the position in it (browser extensions, Windows program, HTML edition) | Reopen it after a reload | Latest 8 |
| Addresses of tabs showing a PDF (browser extensions) | Reopen them when the viewer is switched | Until the tab or the browser is closed |

Removing the extension or clearing the browser's site data deletes this information. The Windows program also keeps the size of its window; deleting its folder `%LOCALAPPDATA%\SanshoPDF` deletes everything.

### Network use

The browser extensions load the PDF the user opened from the site that hosts it. As when the browser opens it normally, that site's cookies are sent with the request. There is no other network use.

The Windows program shows PDFs with the Microsoft Edge WebView2 Runtime. SanshoPDF turns off its address checks (SmartScreen) and the sending of crash reports to Microsoft. Updates and diagnostic data of the runtime itself follow Microsoft's and Windows' settings.

The [demo page](https://ts511kev.github.io/sanshopdf/) is hosted on GitHub Pages, where GitHub may log visitors' IP addresses and similar data. PDFs opened in the demo page are not uploaded.

### Contact

Please use [GitHub Issues](https://github.com/ts511kev/sanshopdf/issues).
