import { $, copyText, escapeHtml } from '../ui.js';

const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });

// Let the browser parse any CSS colour (names, hex, rgb(), hsl(), etc.), then read the pixel back.
export function parseColor(str) {
  if (!str || !CSS.supports('color', str)) return null;
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = '#000'; ctx.fillStyle = str;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  return { r, g, b, a: +(a / 255).toFixed(3) };
}

export const toHex = ({ r, g, b }) => '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('');

export function rgbToHsl({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}
function rgbToHsv({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  const h = rgbToHsl({ r: r * 255, g: g * 255, b: b * 255 }).h;
  return { h, s: Math.round(max ? (d / max) * 100 : 0), v: Math.round(max * 100) };
}
function rgbToCmyk({ r, g, b }) {
  const k = 1 - Math.max(r, g, b) / 255;
  if (k === 1) return { c: 0, m: 0, y: 0, k: 100 };
  const f = (x) => Math.round(((1 - x / 255 - k) / (1 - k)) * 100);
  return { c: f(r), m: f(g), y: f(b), k: Math.round(k * 100) };
}
function luminance({ r, g, b }) {
  const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mix = (c, t, w) => ({ r: Math.round(c.r + (t.r - c.r) * w), g: Math.round(c.g + (t.g - c.g) * w), b: Math.round(c.b + (t.b - c.b) * w) });

export default function (root) {
  root.innerHTML = `
    <div class="row">
      <input type="color" id="pick" value="#4f46e5" style="width:64px;height:48px">
      <input id="txt" class="code" style="flex:1;font-size:1.05rem" value="#4f46e5" spellcheck="false" placeholder="#ff8800, rgb(255 136 0), hsl(32 100% 50%), tomato…">
    </div>
    <div id="err"></div>
    <div class="grid2">
      <div><div class="kv" id="out"></div></div>
      <div>
        <div id="sw" style="height:120px;border-radius:var(--radius);border:1px solid var(--border);display:grid;grid-template-columns:1fr 1fr;overflow:hidden"></div>
        <div id="cr" style="margin-top:.75rem"></div>
      </div>
    </div>
    <h3 style="margin-top:1.25rem">Tints & shades <span class="muted" style="font-weight:400;font-size:.85rem">(click to copy)</span></h3>
    <div id="pal" style="display:grid;grid-template-columns:repeat(11,1fr);gap:4px"></div>`;

  function render(c) {
    const hex = toHex(c), hsl = rgbToHsl(c), hsv = rgbToHsv(c), cmyk = rgbToCmyk(c);
    const alpha = c.a < 1 ? c.a : null;
    const rows = [
      ['HEX', hex.toUpperCase() + (alpha !== null ? Math.round(c.a * 255).toString(16).padStart(2, '0').toUpperCase() : '')],
      ['RGB', alpha !== null ? `rgba(${c.r}, ${c.g}, ${c.b}, ${alpha})` : `rgb(${c.r}, ${c.g}, ${c.b})`],
      ['HSL', alpha !== null ? `hsla(${hsl.h}, ${hsl.s}%, ${hsl.l}%, ${alpha})` : `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`],
      ['HSV / HSB', `${hsv.h}°, ${hsv.s}%, ${hsv.v}%`],
      ['CMYK', `${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%`],
      ['Swift / iOS', `UIColor(red: ${(c.r / 255).toFixed(3)}, green: ${(c.g / 255).toFixed(3)}, blue: ${(c.b / 255).toFixed(3)}, alpha: ${c.a})`],
      ['Android', `Color.argb(${Math.round(c.a * 255)}, ${c.r}, ${c.g}, ${c.b})`],
    ];
    $('#out', root).innerHTML = rows.map(([k, v]) => `<span class="k">${k}</span><span class="v">${escapeHtml(v)}</span><button class="btn sm" data-val="${escapeHtml(v)}">Copy</button>`).join('');
    const white = { r: 255, g: 255, b: 255 }, black = { r: 0, g: 0, b: 0 };
    $('#sw', root).innerHTML = `<div style="background:${hex};color:#fff;display:grid;place-items:center;font-weight:600">White text</div><div style="background:${hex};color:#000;display:grid;place-items:center;font-weight:600">Black text</div>`;
    const grade = (r) => (r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'AA large only' : 'Fail');
    const cw = contrast(c, white), cb = contrast(c, black);
    $('#cr', root).innerHTML = `<div class="kv" style="grid-template-columns:max-content 1fr"><span class="k">vs white</span><span>${cw.toFixed(2)} : 1 · <strong>${grade(cw)}</strong></span><span class="k">vs black</span><span>${cb.toFixed(2)} : 1 · <strong>${grade(cb)}</strong></span></div>`;
    const steps = [0.9, 0.75, 0.6, 0.45, 0.3, 0.15].map((w) => mix(c, white, w)).concat([c], [0.2, 0.4, 0.6, 0.8].map((w) => mix(c, black, w)));
    $('#pal', root).innerHTML = steps.map((s) => { const h = toHex(s); return `<button data-val="${h}" title="${h}" style="height:46px;border:1px solid var(--border);border-radius:6px;background:${h};cursor:pointer;${h === hex ? 'outline:2px solid var(--text);outline-offset:1px' : ''}"></button>`; }).join('');
  }

  function fromText() {
    const c = parseColor($('#txt', root).value.trim());
    $('#err', root).innerHTML = c ? '' : '<div class="error" style="margin-bottom:.75rem">Not a colour the browser understands.</div>';
    if (c) { $('#pick', root).value = toHex(c); render(c); }
  }
  $('#txt', root).addEventListener('input', fromText);
  $('#pick', root).addEventListener('input', (e) => { $('#txt', root).value = e.target.value; fromText(); });
  root.addEventListener('click', (e) => { const v = e.target.closest('[data-val]'); if (v) copyText(v.dataset.val); });
  fromText();
}
