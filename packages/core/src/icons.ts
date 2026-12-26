// Toolbar icons, 24x24, drawn with currentColor so they follow the theme.

const svg = (body: string, extra = "") =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${body}</svg>`;

const magnifier = (inner: string) =>
  svg(`<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.3 15.3 20.5 20.5"/>${inner}`);

const BOOK = `<path d="M12 6.6C10 5.1 7 4.5 3 4.8v13c4-.3 7 .2 9 1.7 2-1.5 5-2 9-1.7v-13c-4-.3-7 .3-9 1.8Z"/><path d="M12 6.6v12.9"/>`;

export const icons = {
  sidebar: svg(`<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/><path d="M5.5 8h1.5M5.5 11h1.5M5.5 14h1.5"/>`),
  open: svg(`<path d="M3 18.8V6a1.8 1.8 0 0 1 1.8-1.8h4L11 6.8h6.7a1.8 1.8 0 0 1 1.8 1.8V11"/><path d="M3 18.8 5.7 12a1.6 1.6 0 0 1 1.5-1h13.3a1 1 0 0 1 .95 1.35l-2.4 6.6a1.6 1.6 0 0 1-1.5 1.05H4a1 1 0 0 1-1-1.2Z"/>`),
  save: svg(`<path d="M5 3.5h11.5L20.5 7.5V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5Z"/><path d="M7.5 3.5v5h8v-5"/><rect x="7" y="13" width="10" height="7.5" rx="0.5"/>`),
  saveAs: svg(`<path d="M4.5 3h10L18 6.5V18a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 3 18V4.5A1.5 1.5 0 0 1 4.5 3Z"/><path d="M6.5 3v4.5h7V3"/><rect x="6" y="11.5" width="9" height="8" rx="0.5"/><path d="m13.2 22.2.7-3.4 6-6a1.75 1.75 0 0 1 2.5 2.5l-6 6Z" fill="var(--sp-bar-bg, var(--sp-bg-raised))"/>`),
  print: svg(`<path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="8" rx="1.5"/><rect x="7" y="14" width="10" height="6.5"/><path d="M17 12h.01"/>`),
  back: svg(`<path d="M15 5 8 12l7 7"/>`),
  forward: svg(`<path d="m9 5 7 7-7 7"/>`),
  pageUp: svg(`<path d="m6 15 6-6 6 6"/>`),
  pageDown: svg(`<path d="m6 9 6 6 6-6"/>`),
  zoomIn: magnifier(`<path d="M10.5 7.5v6M7.5 10.5h6"/>`),
  zoomOut: magnifier(`<path d="M7.5 10.5h6"/>`),
  zoomReset: magnifier(`<ellipse cx="10.5" cy="10.5" rx="2" ry="3"/>`),
  // A page and an arrow turning it clockwise.
  rotate: svg(`<rect x="3" y="10" width="10.5" height="11" rx="1.2"/><path d="M8.5 5H12a6.5 6.5 0 0 1 6.5 6.5V16"/><path d="m15.3 13 3.2 3.2 3.2-3.2"/>`),
  // An open book; with a "1" on its right page when the first page stands alone.
  spread: svg(BOOK),
  spreadCover: svg(`${BOOK}<path d="m15.4 11 1.5-1.1v5"/>`),
  select: svg(`<path d="M5 3.5 18.5 12l-6 1.5L10 19.5Z"/>`),
  text: svg(`<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M8 8h8M12 8v9"/>`),
  // Two arrows chasing each other clockwise round a circle (reloading; spins clockwise).
  reload: svg(`<path d="M4.5 9A8 8 0 0 1 19 7.5"/><path d="M19 3.5v4h-4"/><path d="M19.5 15a8 8 0 0 1-14.5 1.5"/><path d="M5 20.5v-4h4"/>`),
  // Highlighter (cap seam, tapering neck, chisel tip) over the band it leaves, drawn in the
  // marker's current colour.
  marker: svg(`<rect x="2" y="19" width="12.5" height="3" rx="1" fill="var(--sp-marker, #ffd400)" stroke="none"/><g transform="translate(-1.6 1.4) rotate(45 12 12)"><rect x="8.5" y="2.5" width="7" height="9" rx="1.5"/><path d="M8.5 6.2h7"/><path d="M8.5 11.5h7l-1.3 2.6h-4.4Z"/><path d="M9.8 14.1h4.4v2l-4.4 1.3Z" fill="currentColor"/></g>`),
  pen: svg(`<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/><path d="M14.5 5.5l3 3"/>`),
  // Dashed frame (= link frame) around two interlocking chain links. The mask cuts the
  // first link where the second passes over it, so the crossing reads on any background.
  linkFrames: svg(`<defs><mask id="sp-chain-cut" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="#fff"/><path d="M10.5 12.4v-.4a3.2 3.2 0 0 1 3.2-3.2" stroke="#000" stroke-width="4" transform="translate(12 12) scale(.66) translate(-12 -12) rotate(-45 12 12)"/></mask></defs><rect x="2.5" y="2.5" width="19" height="19" rx="2" stroke-dasharray="2.6 2.4" stroke-width="1.4"/><g transform="translate(12 12) scale(.66) translate(-12 -12)" stroke-width="2.5"><g mask="url(#sp-chain-cut)"><g transform="rotate(-45 12 12)"><rect x="2" y="8.8" width="11.5" height="6.4" rx="3.2"/></g></g><g transform="rotate(-45 12 12)"><rect x="10.5" y="8.8" width="11.5" height="6.4" rx="3.2"/></g></g>`),
  // A link with the window that opens from it, struck through; the mask keeps a gap along the stroke.
  previewOff: svg(`<defs><mask id="sp-slash-cut" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="#fff" stroke="none"/><path d="M3 3 21 21" stroke="#000" stroke-width="5.4"/></mask></defs><g mask="url(#sp-slash-cut)"><path d="M3 4.5h9" stroke-width="2.2"/><rect x="6.5" y="8.5" width="15" height="12" rx="1.5"/><path d="M6.5 12.2h15"/></g><path d="M3 3 21 21"/>`),
  dark: svg(`<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.6 6.6 0 0 0 10.5 10.5Z"/>`),
  find: svg(`<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.3 15.3 20.5 20.5"/>`),
  help: svg(`<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6"/><path d="M12 17.2h.01" stroke-width="2.4"/>`),
  modules: svg(`<path d="M12 3 20 7.5v9L12 21l-8-4.5v-9Z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>`),
  pin: svg(`<path d="M8 3.5h8"/><path d="M9.3 3.5v6.3L6.5 13v2h11v-2l-2.8-3.2V3.5"/><path d="M12 15v6"/>`),
  close: svg(`<path d="M6 6l12 12M18 6 6 18"/>`),
  newTab: svg(`<rect x="2.5" y="5.5" width="8.5" height="13" rx="1"/><path d="M2.5 9.5H11"/><rect x="13" y="5.5" width="8.5" height="13" rx="1" stroke-width="2.6"/><path d="M13 9.5h8.5" stroke-width="2.2"/>`),
  newWindow: svg(`<rect x="2.5" y="3.5" width="12" height="10" rx="1"/><rect x="9.5" y="10.5" width="12" height="10" rx="1" stroke-width="2.6" fill="var(--sp-bar-bg, var(--sp-bg-raised))"/>`),
  jump: svg(`<path d="M4 15.5C5 8 13 5 18.5 10.5"/><path d="M19 6.5v4.5h-4.5"/><path d="M8 18.5h12" /><path d="M10.5 21h7"/>`),
  upload: svg(`<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15"/>`),
  chevronUp: svg(`<path d="m6 15 6-6 6 6"/>`),
  chevronDown: svg(`<path d="m6 9 6 6 6-6"/>`),
  outline: svg(`<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />`),
  thumbs: svg(`<rect x="4" y="3.5" width="7" height="8" rx="1"/><rect x="13" y="3.5" width="7" height="8" rx="1"/><rect x="4" y="13.5" width="7" height="8" rx="1"/><rect x="13" y="13.5" width="7" height="8" rx="1"/>`),
} as const;

export type IconName = keyof typeof icons;
