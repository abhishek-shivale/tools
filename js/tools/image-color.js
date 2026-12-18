import { $, dropZone, loadImage, copyText, toast } from '../ui.js';
import { toHex, rgbToHsl } from './color.js';

// Simple palette: quantize to 4 bits per channel, count, then merge near-duplicates.
function palette(img, count = 8) {
  const k = Math.min(1, 160 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  const buckets = new Map();
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    const key = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
    const b = buckets.get(key) || { r: 0, g: 0, b: 0, n: 0 };
    b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2]; b.n++;
    buckets.set(key, b);
  }
  const sorted = [...buckets.values()].map((b) => ({ r: Math.round(b.r / b.n), g: Math.round(b.g / b.n), b: Math.round(b.b / b.n), n: b.n })).sort((a, b) => b.n - a.n);
  const out = [];
  for (const col of sorted) {
    if (out.every((o) => (o.r - col.r) ** 2 + (o.g - col.g) ** 2 + (o.b - col.b) ** 2 > 40 ** 2)) out.push(col);
    if (out.length >= count) break;
  }
  const total = sorted.reduce((s, c) => s + c.n, 0);
  return out.map((c) => ({ ...c, pct: (c.n / total) * 100 }));
}

export default function (root) {
  root.innerHTML = `
    <div id="dz"></div>
    <div id="editor" hidden>
      <div class="row"><span class="muted">Hover to inspect, click to save a colour.</span><span class="spacer"></span><button class="btn" data-a="new">Open another image</button></div>
      <div style="display:flex;gap:1rem;flex-wrap:wrap;align-items:flex-start">
        <div style="flex:1 1 420px;min-width:0;position:relative" id="wrap">
          <canvas id="cv" style="max-width:100%;cursor:crosshair;border-radius:6px;display:block"></canvas>
          <canvas id="lens" width="110" height="110" style="position:absolute;pointer-events:none;border-radius:50%;border:3px solid #fff;box-shadow:0 2px 10px #0006;display:none"></canvas>
        </div>
        <div class="panel" style="flex:0 0 260px">
          <div class="label">Under cursor</div>
          <div class="row" style="margin:.4rem 0 1rem"><span id="cur" class="swatch" style="width:44px;height:44px"></span><span id="curv" class="mono"></span></div>
          <div class="label">Picked <button class="btn sm" data-a="clearpicks" style="float:right">Clear</button></div>
          <div id="picks" style="margin-top:.5rem"></div>
        </div>
      </div>
      <h3 style="margin-top:1.25rem">Dominant colours</h3>
      <div id="pal" style="display:flex;border-radius:8px;overflow:hidden;height:70px"></div>
      <div id="palv" style="display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.5rem"></div>
    </div>`;

  const cv = $('#cv', root), ctx = cv.getContext('2d', { willReadFrequently: true }), lens = $('#lens', root), lctx = lens.getContext('2d');
  const picks = [];
  const fmt = (c) => { const h = rgbToHsl(c); return [toHex(c), `rgb(${c.r}, ${c.g}, ${c.b})`, `hsl(${h.h}, ${h.s}%, ${h.l}%)`]; };

  async function open(f) {
    const url = URL.createObjectURL(f);
    try {
      const img = await loadImage(url);
      cv.width = img.naturalWidth; cv.height = img.naturalHeight;
      ctx.drawImage(img, 0, 0);
      $('#dz', root).hidden = true; $('#editor', root).hidden = false;
      const p = palette(cv);
      $('#pal', root).innerHTML = p.map((c) => `<button data-hex="${toHex(c)}" title="${toHex(c)}" style="flex:${Math.max(c.pct, 4)};background:${toHex(c)};border:0;cursor:pointer"></button>`).join('');
      $('#palv', root).innerHTML = p.map((c) => `<button class="btn sm" data-hex="${toHex(c)}"><span class="swatch" style="background:${toHex(c)};width:14px;height:14px"></span>${toHex(c)} <span class="muted">${c.pct.toFixed(0)}%</span></button>`).join('');
    } catch (e) { toast(e.message, 'err'); } finally { URL.revokeObjectURL(url); }
  }

  const at = (e) => {
    const b = cv.getBoundingClientRect();
    const x = Math.floor((e.clientX - b.left) * cv.width / b.width), y = Math.floor((e.clientY - b.top) * cv.height / b.height);
    return [Math.min(cv.width - 1, Math.max(0, x)), Math.min(cv.height - 1, Math.max(0, y)), b];
  };
  const read = (x, y) => { const [r, g, b] = ctx.getImageData(x, y, 1, 1).data; return { r, g, b }; };

  cv.addEventListener('pointermove', (e) => {
    const [x, y, b] = at(e), c = read(x, y);
    $('#cur', root).style.background = toHex(c);
    $('#curv', root).innerHTML = fmt(c).join('<br>');
    // magnifier: 11×11 pixels around the cursor, scaled up 10×
    lens.style.display = 'block';
    const wrapB = $('#wrap', root).getBoundingClientRect();
    lens.style.left = e.clientX - wrapB.left + 18 + 'px';
    lens.style.top = e.clientY - wrapB.top + 18 + 'px';
    lctx.imageSmoothingEnabled = false;
    lctx.clearRect(0, 0, 110, 110);
    lctx.drawImage(cv, x - 5, y - 5, 11, 11, 0, 0, 110, 110);
    lctx.strokeStyle = '#fff'; lctx.lineWidth = 2; lctx.strokeRect(50, 50, 10, 10);
  });
  cv.addEventListener('pointerleave', () => (lens.style.display = 'none'));
  cv.addEventListener('click', (e) => {
    const [x, y] = at(e), c = read(x, y);
    picks.unshift(c);
    if (picks.length > 12) picks.pop();
    renderPicks();
    copyText(toHex(c));
  });
  function renderPicks() {
    $('#picks', root).innerHTML = picks.length ? picks.map((c) => { const [hex, rgb] = fmt(c); return `<div class="row" style="margin:.25rem 0"><span class="swatch" style="background:${hex}"></span><button class="btn sm" data-hex="${hex}">${hex}</button><button class="btn sm" data-hex="${rgb}">${rgb}</button></div>`; }).join('') : '<span class="muted">Click the image to pick.</span>';
  }
  root.addEventListener('click', (e) => {
    const h = e.target.closest('[data-hex]');
    if (h) copyText(h.dataset.hex);
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'new') { $('#editor', root).hidden = true; $('#dz', root).hidden = false; }
    if (a === 'clearpicks') { picks.length = 0; renderPicks(); }
  });
  renderPicks();
  return dropZone($('#dz', root), { label: 'Drop an image to pick colours from', onFiles: ([f]) => open(f) });
}
