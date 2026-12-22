# Building SanshoPDF for Firefox from source

This archive is the source of the Firefox add-on SanshoPDF, for reviewers at Mozilla.

## Requirements

- Any OS that runs Node.js (built on Windows 11, x64)
- Node.js 24 or later with its npm (built with Node.js 26.15.1, npm 11.21.3)
- Internet access for `npm ci`

## Build

In the folder of this file:

```
npm ci
npm run build -w @sanshopdf/firefox-ext
```

The unpacked add-on is written to `packages/firefox-ext/build/`. Its files are the same as those in
the submitted package. The same files are also packed as `release/<version>/SanshoPDF-firefox-<version>.zip`.

## Layout

| Folder | Contents |
| --- | --- |
| `packages/firefox-ext` | Manifest, background script and build script (`build.mjs`) |
| `packages/chromium-ext` | Viewer page, popup and messages, shared with the Chromium edition |
| `packages/core` | The PDF viewer |
| `icon/build` | Icons, rendered from `icon/*.svg` by `scripts/icon.mjs` (needs Chrome or Edge, so the PNG files are included) |

`packages/standalone` and `packages/vscode-ext` hold only their `package.json`, which `npm ci` needs to match
the lockfile. Those editions are not part of this add-on.

## How the code is processed

- The add-on's own TypeScript and CSS are bundled and minified with esbuild.
- PDF.js (`pdfjs-dist`, version in `package-lock.json`) comes unmodified from npm. Its library code is bundled
  into `viewer.js`; its worker, CMaps, standard fonts, WebAssembly decoders and ICC profile are copied to `pdfjs/`.
  Source: https://github.com/mozilla/pdf.js
- No code is loaded from remote servers.
