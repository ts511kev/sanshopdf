<p align="center">
  <img src="icon/icon.svg" width="112" alt="">
</p>

<h1 align="center">SanshoPDF</h1>

<p align="center">
  A PDF viewer that previews references as you read
</p>

<p align="center">
  <b>English</b> | <a href="README.ja.md">日本語</a>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2b7a4b" alt="License: MIT"></a>
  <a href="https://chromewebstore.google.com/detail/sanshopdf/ciladjcfhnkocgkcnigdeopokljcipbb"><img src="https://img.shields.io/badge/Chrome%20%2F%20Edge-128%2B-4285F4?logo=googlechrome&logoColor=white" alt="Chrome / Edge 128+"></a>
  <a href="https://addons.mozilla.org/firefox/addon/sanshopdf/"><img src="https://img.shields.io/badge/Firefox-145%2B-FF7139?logo=firefoxbrowser&logoColor=white" alt="Firefox 145+"></a>
  <a href="https://marketplace.visualstudio.com/items?itemName=ts511kev.sanshopdf-vscode"><img src="https://img.shields.io/badge/VS%20Code-1.95%2B-007ACC" alt="VS Code 1.95+"></a>
  <img src="https://img.shields.io/badge/LaTeX-SyncTeX-008080?logo=latex&logoColor=white" alt="LaTeX SyncTeX">
</p>

<p align="center">
  <a href="https://ts511kev.github.io/sanshopdf/"><b>Try it in your browser</b></a>
  ·
  <a href="https://github.com/ts511kev/sanshopdf/releases/latest"><b>Download</b></a>
  ·
  <a href="#installation">Installation</a>
  ·
  <a href="#features">Features</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/preview-dark.jpg">
    <img src="docs/images/preview-light.jpg" width="860" alt="Hovering over a reference to an equation shows the equation and a figure in a small window">
  </picture>
</p>

SanshoPDF is a PDF viewer for reading with link previews. Hover over a link inside a document, and its target (a figure, an equation, a citation and so on) appears in a small window.
It is very much a tool made to suit my own needs, and it is built with the help of generative AI.

It is currently available in five editions.

| Edition | How it works |
| --- | --- |
| Single HTML file | Just open one file in a browser. Nothing to install, works offline |
| Windows program | For those who want PDF files associated with SanshoPDF: double-click a PDF and it opens in SanshoPDF. One program file (exe), nothing to install, works offline |
| Chromium extension (Chrome / Edge) | Shows PDFs opened in the browser in SanshoPDF. Available from the [Chrome Web Store](https://chromewebstore.google.com/detail/sanshopdf/ciladjcfhnkocgkcnigdeopokljcipbb) |
| Firefox extension | Shows PDFs opened in the browser in SanshoPDF. Available from [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/sanshopdf/) |
| VS Code extension | Shows PDFs in VS Code, with SyncTeX support for LaTeX. Available from the [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=ts511kev.sanshopdf-vscode) |

All files can be downloaded from [Releases](https://github.com/ts511kev/sanshopdf/releases). The interface is available in English and Japanese, and follows the language of your browser, VS Code or Windows.

## Features

- **Link previews**
  The main feature. Hover over a link inside the document to see its target in a small window.
  Drag the window to move or resize it. Moving it or pressing the pin button keeps it open.
  Links inside the window open further previews.
  From the window you can jump to the target in the document, or open it in a new tab or window.
  A toolbar button turns the previews off.
- **Reading position**
  Opening the same PDF again starts where you left off.
- **Two-page view**
  Shows two pages side by side. The first page (the cover) can also stand alone.
- **Page rotation**
  Turns the view in steps of 90 degrees, for wide tables and scanned PDFs.
- **Link frames**
  Draws a frame around each link, as many viewers do.
- **Dark mode**
  Simply inverts the colors and adjusts the tone.
- **LaTeX `animate` package**
  Plays animations made with the LaTeX animate package. It has nothing to do with the purpose of this tool; I added it for fun.
- **SyncTeX** (VS Code extension)
  Jumps between matching places in the .tex file and the PDF.

The "?" button lists all controls and shortcuts.

## Requirements

- Windows program: 64-bit Windows 11. Windows 10 should also work with the [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/), but has not been tested
- Chromium extension: Chrome / Edge 128 or later
- Firefox extension: Firefox 145 or later
- VS Code extension: VS Code 1.95 or later

## Installation

### Single HTML file

Open `SanshoPDF-<version>.html` from Releases in a browser. That is all.

### Windows program

This edition is for those who want to associate PDF files with SanshoPDF, so that double-clicking a PDF in Explorer opens it there. To read PDFs on the web, use a browser extension.

1. Extract `SanshoPDF-windows-<version>.zip` from Releases and put `SanshoPDF.exe` in a folder that you will keep. There is nothing to install.
2. Associate PDF files with it: right-click a PDF, choose "Open with" and "Choose another app", select `SanshoPDF.exe` from your PC, and press "Always". From then on, double-clicking a PDF opens it in SanshoPDF. To try it first, press "Just once".

The program is not digitally signed, so Windows may show "Windows protected your PC" when you first start it. If you downloaded it from the Releases of this repository, "More info" and "Run anyway" start it.

To update, close all SanshoPDF windows and replace `SanshoPDF.exe` with the new one in the same place. To remove it, delete the file and the folder `%LOCALAPPDATA%\SanshoPDF`, where its settings are kept.

### Chromium extension

#### Chrome

1. Open the [Chrome Web Store](https://chromewebstore.google.com/detail/sanshopdf/ciladjcfhnkocgkcnigdeopokljcipbb) in Chrome and press "Add to Chrome".
2. To open PDFs on your computer (`file://`), open "Details" of SanshoPDF in `chrome://extensions` and turn on "Allow access to file URLs".
3. Pin SanshoPDF from the puzzle icon (Extensions) in the toolbar to keep its button at hand.

#### Edge

1. Open the [Chrome Web Store](https://chromewebstore.google.com/detail/sanshopdf/ciladjcfhnkocgkcnigdeopokljcipbb) in Edge. If a message at the top of the page asks you to allow extensions from other stores, allow it. Then press the button that adds the extension.
2. To open PDFs on your computer (`file://`), open "Details" of SanshoPDF in `edge://extensions` and turn on "Allow access to file URLs".
3. Turn on "Show in toolbar" for SanshoPDF from the puzzle icon (Extensions) in the toolbar to keep its button at hand.

#### Installing from Releases

To use a version that is not in the store yet, extract `SanshoPDF-chromium-<version>.zip` from Releases to a folder that you will keep. Turn on "Developer mode" in `chrome://extensions` or `edge://extensions`, press "Load unpacked" and select that folder. Remove the store version first, so that only one is installed.

#### How to use (Chrome and Edge)

The SanshoPDF button in the toolbar switches between the browser's built-in viewer and SanshoPDF.
"Open an empty viewer" in the same menu opens SanshoPDF without a PDF in a new tab, a new window or this window (the current tab). It always opens SanshoPDF, whichever viewer is selected.

### Firefox extension

1. Open [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/sanshopdf/) in Firefox and press "Add to Firefox".
2. Pin SanshoPDF from the puzzle icon (Extensions) in the toolbar to keep its button at hand.
3. If the SanshoPDF menu asks you to allow access to all websites, press "Allow access".

It works the same way as the Chromium extension, except that Firefox does not let extensions read files on your computer. PDFs on your computer (`file://`) therefore open in Firefox's built-in viewer. To read one in SanshoPDF, use SanshoPDF's Open button or drag the file onto the viewer.

Use "Save as" to save a PDF with your annotations. The first time, Firefox asks you to allow downloads; once allowed, a dialog lets you choose the place and the file name. Firefox does not let extensions write to the open file directly, so to overwrite it, choose the original file in that dialog.

### VS Code extension

Install it from the [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=ts511kev.sanshopdf-vscode), or search for "SanshoPDF" in the Extensions view of VS Code.

## Build

Node.js is required.

```powershell
npm install
```

Build all editions (the files are written to `release/<version>/`):

```powershell
npm run build
```

The Windows program is built on 64-bit Windows only. The build downloads the WebView2 SDK from nuget.org.

## Third-party modules

| Module | License |
| --- | --- |
| [PDF.js](https://mozilla.github.io/pdf.js/) (pdfjs-dist) | Apache-2.0 |
| [Adobe CMaps](https://github.com/adobe-type-tools/cmap-resources) (bundled with PDF.js) | BSD-3-Clause |
| [Foxit standard fonts](https://pdfium.googlesource.com/pdfium/) (bundled with PDF.js) | BSD-3-Clause |
| [OpenJPEG](https://github.com/uclouvain/openjpeg) (bundled with PDF.js) | BSD-2-Clause |
| [PDFium JBIG2 decoder](https://pdfium.googlesource.com/pdfium/) (bundled with PDF.js) | BSD-3-Clause, Apache-2.0 |
| [qcms](https://github.com/FirefoxGraphics/qcms) (bundled with PDF.js) | MIT |
| CGATS001Compat ICC profile (bundled with PDF.js) | CC0-1.0 |
| [WebView2 SDK](https://developer.microsoft.com/microsoft-edge/webview2/) (Windows program) | BSD-3-Clause |
| [esbuild](https://esbuild.github.io/) (development only) | MIT |
| [TypeScript](https://www.typescriptlang.org/) (development only) | Apache-2.0 |
| [@vscode/vsce](https://github.com/microsoft/vscode-vsce) (development only) | MIT |
| [@types/vscode](https://github.com/DefinitelyTyped/DefinitelyTyped) (development only) | MIT |

## Feedback and security

Report bugs and send requests in [Issues](https://github.com/ts511kev/sanshopdf/issues). For security problems, do not use Issues; see the [security policy](SECURITY.md) for how to report them privately.

## License

[MIT License](LICENSE)

