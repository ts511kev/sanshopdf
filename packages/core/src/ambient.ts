const K = 0x5a;
const dec = (a: number[]) => String.fromCharCode(...a.map((c) => c ^ K));
const SEQ = [124, 124, 114, 114, 127, 125, 127, 125, 24, 27].map((c) => c ^ K);
const L1 = [28, 31, 12, 31, 8, 122, 14, 19, 23, 31, 123, 123, 123];
const L2 = [9, 14, 21, 10];

let styled = false;

function style() {
  if (styled) return;
  styled = true;
  const hues = Array.from({ length: 13 }, (_, i) => `hsl(${(i * 60) % 360} 100% 55%)`).join(",");
  const s = document.createElement("style");
  s.textContent = `
.sp-a0{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:0}
.sp-a0::before{content:"";position:absolute;left:50%;top:50%;width:300vmax;height:300vmax;margin:-150vmax 0 0 -150vmax;background:conic-gradient(${hues});animation:sp-a2 3s linear infinite}
.sp-a3 .sp-viewerContainer{background:transparent!important}
.sp-a3 .sp-viewerContainer{z-index:1}
.sp-a4{display:flex;align-items:center;gap:8px;flex:none;margin:0 6px;padding:2px 4px 2px 10px;border-radius:6px;background:#141413}
.sp-a5{font:900 15px/1.1 system-ui,sans-serif;letter-spacing:.06em;background:linear-gradient(90deg,${hues});background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:sp-a6 1s linear infinite;filter:drop-shadow(0 0 6px rgba(255,255,255,.85))}
.sp-a7{border:0;border-radius:5px;background:#e0201b;color:#fff;font:700 13px system-ui,sans-serif;padding:3px 10px;cursor:pointer}
.sp-a7:hover{background:#c41612}
@keyframes sp-a2{to{transform:rotate(360deg)}}
@keyframes sp-a6{to{background-position:-200% 0}}
`;
  document.head.append(s);
}

export function installAmbient(root: HTMLElement, after: HTMLElement, main: HTMLElement) {
  let buf: number[] = [];
  let layer: HTMLElement | null = null;
  let banner: HTMLElement | null = null;

  const off = () => {
    layer?.remove();
    banner?.remove();
    layer = banner = null;
    root.classList.remove("sp-a3");
  };
  const on = () => {
    if (layer) return;
    style();
    layer = document.createElement("div");
    layer.className = "sp-a0";
    main.prepend(layer);
    root.classList.add("sp-a3");
    banner = document.createElement("div");
    banner.className = "sp-a4";
    const txt = document.createElement("span");
    txt.className = "sp-a5";
    txt.textContent = dec(L1);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "sp-a7";
    b.textContent = dec(L2);
    b.addEventListener("click", off);
    banner.append(txt, b);
    after.after(banner);
  };

  window.addEventListener("keydown", (e) => {
    const c = e.keyCode;
    buf.push(c);
    if (buf.length > SEQ.length) buf = buf.slice(-SEQ.length);
    if (buf.length === SEQ.length && buf.every((v, i) => v === SEQ[i])) {
      buf = [];
      on();
    }
  });
}
