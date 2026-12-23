// Autoscroll: click the wheel button, then move the mouse to scroll that way. Done here
// rather than left to the browser, which offers it on some systems only.
import { h, clamp } from "./dom";

/** Within this distance of the clicked point nothing moves (px). */
const DEAD_ZONE = 15;
/** Speed in px/ms = distance ^ EXPONENT * FACTOR: slow near the point, fast far away. */
const EXPONENT = 2.2;
const FACTOR = 0.000008;
const MAX_SPEED = 8;

const ARROW = "M12 2.5 15.5 7h-7Z";

function svg(size: number, body: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="#222" stroke="#fff" stroke-width="1.2" stroke-linejoin="round" paint-order="stroke">${body}</svg>`;
}

const arrows = (angles: number[]) => angles.map((a) => `<path d="${ARROW}" transform="rotate(${a} 12 12)"/>`).join("");
const DOT = `<circle cx="12" cy="12" r="2.2"/>`;

/** Mouse pointer: a dot with an arrow in the direction of scrolling (-1, 0 or 1 per axis). */
function cursor(x: number, y: number) {
  if (!x && !y) return "all-scroll";
  const angle = Math.round((Math.atan2(x, -y) * 180) / Math.PI);
  return `url("data:image/svg+xml,${encodeURIComponent(svg(32, arrows([angle]) + DOT))}") 16 16, all-scroll`;
}

function speed(d: number) {
  const a = Math.abs(d);
  return a <= DEAD_ZONE ? 0 : Math.sign(d) * Math.min(MAX_SPEED, a ** EXPONENT * FACTOR);
}

/**
 * Let the wheel button scroll `scroller`. A click starts scrolling until the next click,
 * key or wheel turn; holding the button scrolls until it is released. `host` holds a
 * transparent sheet meanwhile, so nothing below the mouse reacts.
 */
export function enableAutoscroll(scroller: HTMLElement, host: HTMLElement) {
  scroller.addEventListener("mousedown", (e) => {
    if (e.button !== 1) return;
    e.preventDefault(); // the browser's own autoscroll
    const canX = scroller.scrollWidth > scroller.clientWidth;
    const canY = scroller.scrollHeight > scroller.clientHeight;
    if (canX || canY) start(scroller, host, e.clientX, e.clientY, canX, canY);
  });
  // No new tab from a link, and no paste on Linux.
  scroller.addEventListener("auxclick", (e) => {
    if (e.button === 1) e.preventDefault();
  });
}

function start(scroller: HTMLElement, host: HTMLElement, ox: number, oy: number, canX: boolean, canY: boolean) {
  const mark = h("div", {
    class: "sp-autoscroll-mark",
    html: svg(30, arrows([...(canY ? [0, 180] : []), ...(canX ? [90, 270] : [])]) + DOT),
  });
  mark.style.left = `${ox}px`;
  mark.style.top = `${oy}px`;
  const sheet = h("div", { class: "sp-autoscroll" }, mark);
  sheet.style.cursor = cursor(0, 0);
  host.append(sheet);

  let vx = 0;
  let vy = 0;
  let left = scroller.scrollLeft;
  let top = scroller.scrollTop;
  let last = performance.now();
  let held = true;
  let direction = "0,0";
  let frame = 0;

  const move = (e: MouseEvent) => {
    vx = canX ? speed(e.clientX - ox) : 0;
    vy = canY ? speed(e.clientY - oy) : 0;
    const now = `${Math.sign(vx)},${Math.sign(vy)}`;
    if (now === direction) return;
    direction = now;
    sheet.style.cursor = cursor(Math.sign(vx), Math.sign(vy));
  };
  const step = (now: number) => {
    const dt = clamp(now - last, 0, 100);
    last = now;
    // Kept here with their fractions, which the element's own scroll position may drop.
    if (vx) scroller.scrollLeft = left = clamp(left + vx * dt, 0, scroller.scrollWidth - scroller.clientWidth);
    if (vy) scroller.scrollTop = top = clamp(top + vy * dt, 0, scroller.scrollHeight - scroller.clientHeight);
    frame = requestAnimationFrame(step);
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    listening.abort();
    sheet.remove();
  };
  const press = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    stop();
  };
  const release = (e: MouseEvent) => {
    if (e.button !== 1 || !held) return;
    held = false;
    if (vx || vy) stop();
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
    }
    stop();
  };

  const listening = new AbortController();
  const on = { capture: true, signal: listening.signal };
  window.addEventListener("mousemove", move, on);
  window.addEventListener("mouseup", release, on);
  window.addEventListener("keydown", key, on);
  window.addEventListener("wheel", stop, { ...on, passive: true });
  window.addEventListener("blur", stop, { signal: listening.signal });
  sheet.addEventListener("mousedown", press);
  frame = requestAnimationFrame(step);
}
