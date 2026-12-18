import { $, dropZone, loadImage, download, canvasToBlob, formatOptions, extFor, baseName, formatBytes, toast } from '../ui.js';

const RATIOS = [['Free', null], ['1:1', 1], ['4:3', 4 / 3], ['3:2', 3 / 2], ['16:9', 16 / 9], ['3:4', 3 / 4], ['2:3', 2 / 3], ['9:16', 9 / 16]];
const CURSORS = { nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize', n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', move: 'move' };
const HANDLE = 12; // hit radius in screen pixels
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export default function (root) {
  root.innerHTML = `
    <div id="dz"></div>
    <div id="editor" hidden>
      <div class="toolbar">
        <span class="label">Aspect</span>
        <span class="seg" id="ratios">${RATIOS.map(([l], i) => `<button data-r="${i}" class="${i ? '' : 'on'}">${l}</button>`).join('')}</span>
        <label>Custom <input type="text" id="custom" placeholder="5:4" style="width:4.5em"></label>
      </div>
      <div class="toolbar">
        <button class="btn" data-a="rotl" title="Rotate left">⟲ Rotate</button>
        <button class="btn" data-a="rotr" title="Rotate right">⟳ Rotate</button>
        <button class="btn" data-a="fliph">⇋ Flip H</button>
        <button class="btn" data-a="flipv">⇵ Flip V</button>
        <span class="seg" id="shape"><button class="on" data-s="rect">▭ Rectangle</button><button data-s="circle">◯ Circle</button></span>
        <button class="btn" data-a="all">Select all</button>
        <span class="spacer"></span>
        <button class="btn" data-a="new">Open another image</button>
      </div>
      <div style="display:flex;gap:1rem;flex-wrap:wrap;align-items:flex-start">
        <div id="wrap" style="flex:1 1 480px;min-width:0;display:flex;justify-content:center">
          <canvas id="cv" tabindex="0" class="checker" style="touch-action:none;border-radius:6px;max-width:100%" aria-label="Crop area. Drag to select; arrow keys move the selection."></canvas>
        </div>
        <div class="panel" style="flex:0 0 270px">
          <div class="label" style="margin-bottom:.4rem">Selection (pixels)</div>
          <div style="display:grid;grid-template-columns:auto 1fr auto 1fr;gap:.4rem;align-items:center">
            <span>X</span><input type="number" id="sx" min="0"><span>Y</span><input type="number" id="sy" min="0">
            <span>W</span><input type="number" id="sw" min="1"><span>H</span><input type="number" id="sh" min="1">
          </div>
          <div class="muted" id="orig" style="font-size:.85rem;margin:.5rem 0"></div>
          <hr style="border:0;border-top:1px solid var(--border);margin:.75rem 0">
          <label class="field"><span>Format</span><select id="fmt">${formatOptions('image/png')}</select></label>
          <label class="field" id="qwrap"><span>Quality <span id="qv">90</span>%</span><input type="range" id="q" min="10" max="100" value="90"></label>
          <div class="label" style="margin-bottom:.4rem">Preview</div>
          <canvas id="pv" class="checker" style="max-width:100%;max-height:180px;border-radius:6px;border:1px solid var(--border)"></canvas>
          <div class="muted" id="outinfo" style="font-size:.85rem;margin:.3rem 0 .75rem"></div>
          <button class="btn primary" data-a="save" style="width:100%;justify-content:center">Download cropped image</button>
        </div>
      </div>
      <p class="muted" style="font-size:.85rem">Tip: drag inside the box to move it, drag outside it to draw a new one, drag the handles to resize. Arrow keys nudge it (Shift = 10px).</p>
    </div>`;

  const cv = $('#cv', root), ctx = cv.getContext('2d'), pv = $('#pv', root);
  let src = null, W = 0, H = 0, sel = null, ratio = null, scale = 1, drag = null, name = 'image', shape = 'rect', raf = 0;

  // ----- geometry -----
  // Largest box of the current ratio that fits, centred, optionally shrunk by `k`.
  function fullSel(k = 1) {
    let w = W, h = H;
    if (ratio) { h = W / ratio; if (h > H) { h = H; w = H * ratio; } }
    w *= k; h *= k;
    return { x: (W - w) / 2, y: (H - h) / 2, w, h };
  }
  function fromAnchor(ax, ay, px, py) {
    px = clamp(px, 0, W); py = clamp(py, 0, H);
    const sx = px < ax ? -1 : 1, sy = py < ay ? -1 : 1;
    let w = Math.abs(px - ax), h = Math.abs(py - ay);
    if (ratio) {
      const maxW = sx > 0 ? W - ax : ax, maxH = sy > 0 ? H - ay : ay;
      w = Math.max(w, h * ratio); h = w / ratio;
      if (w > maxW) { w = maxW; h = w / ratio; }
      if (h > maxH) { h = maxH; w = h * ratio; }
    }
    return { x: sx > 0 ? ax : ax - w, y: sy > 0 ? ay : ay - h, w, h };
  }
  function handles() {
    const { x, y, w, h } = sel, pts = [['nw', x, y], ['ne', x + w, y], ['sw', x, y + h], ['se', x + w, y + h]];
    if (!ratio) pts.push(['n', x + w / 2, y], ['s', x + w / 2, y + h], ['w', x, y + h / 2], ['e', x + w, y + h / 2]);
    return pts;
  }
  function hit(ix, iy) {
    const r = HANDLE / scale;
    for (const [n, hx, hy] of handles()) if (Math.abs(ix - hx) <= r && Math.abs(iy - hy) <= r) return n;
    if (ix > sel.x && ix < sel.x + sel.w && iy > sel.y && iy < sel.y + sel.h) return 'move';
    return null;
  }
  const rounded = () => {
    const x = Math.round(sel.x), y = Math.round(sel.y);
    return { x, y, w: Math.max(1, Math.min(W - x, Math.round(sel.w))), h: Math.max(1, Math.min(H - y, Math.round(sel.h))) };
  };

  // ----- drawing -----
  function layout() {
    if (!src) return;
    const avail = $('#wrap', root).clientWidth || 600;
    const maxH = Math.max(280, window.innerHeight * 0.68);
    scale = Math.min(avail / W, maxH / H, 4);
    const dpr = window.devicePixelRatio || 1;
    cv.style.width = W * scale + 'px'; cv.style.height = H * scale + 'px';
    cv.width = Math.round(W * scale * dpr); cv.height = Math.round(H * scale * dpr);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    draw();
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0);
    const { x, y, w, h } = sel, lw = 1 / scale;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    if (shape === 'circle') ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    else ctx.rect(x, y, w, h);
    ctx.fill('evenodd');
    // rule-of-thirds guides
    ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = lw;
    ctx.beginPath();
    for (const f of [1 / 3, 2 / 3]) { ctx.moveTo(x + w * f, y); ctx.lineTo(x + w * f, y + h); ctx.moveTo(x, y + h * f); ctx.lineTo(x + w, y + h * f); }
    ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * lw;
    ctx.strokeRect(x, y, w, h);
    const hs = 8 / scale;
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#4f46e5'; ctx.lineWidth = lw * 1.5;
    for (const [, hx, hy] of handles()) { ctx.fillRect(hx - hs / 2, hy - hs / 2, hs, hs); ctx.strokeRect(hx - hs / 2, hy - hs / 2, hs, hs); }
    ctx.restore();
    const r = rounded();
    $('#sx', root).value = r.x; $('#sy', root).value = r.y; $('#sw', root).value = r.w; $('#sh', root).value = r.h;
    $('#outinfo', root).textContent = `Output: ${r.w} × ${r.h} px`;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(drawPreview);
  }

  function output() {
    const r = rounded(), type = $('#fmt', root).value;
    const c = document.createElement('canvas');
    c.width = r.w; c.height = r.h;
    const x = c.getContext('2d');
    if (type === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, r.w, r.h); }
    if (shape === 'circle') { x.beginPath(); x.ellipse(r.w / 2, r.h / 2, r.w / 2, r.h / 2, 0, 0, Math.PI * 2); x.clip(); }
    x.drawImage(src, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    return c;
  }

  function drawPreview() {
    const out = output();
    const k = Math.min(1, 240 / out.width, 180 / out.height);
    pv.width = Math.max(1, Math.round(out.width * k)); pv.height = Math.max(1, Math.round(out.height * k));
    const p = pv.getContext('2d');
    p.imageSmoothingQuality = 'high';
    p.drawImage(out, 0, 0, pv.width, pv.height);
  }

  // ----- loading & transforms -----
  async function open(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      const c = document.createElement('canvas');
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      c.getContext('2d').drawImage(img, 0, 0);
      name = baseName(file.name);
      setSource(c);
      $('#orig', root).textContent = `Original: ${W} × ${H} px · ${formatBytes(file.size)}`;
      $('#dz', root).hidden = true; $('#editor', root).hidden = false;
      if (file.type === 'image/jpeg' || file.type === 'image/webp') $('#fmt', root).value = file.type;
      updateQ();
      layout();
      cv.focus({ preventScroll: true });
    } catch (e) { toast(e.message, 'err'); } finally { URL.revokeObjectURL(url); }
  }
  function setSource(c) { src = c; W = c.width; H = c.height; sel = fullSel(0.8); }

  function transform(kind) {
    const c = document.createElement('canvas');
    const rot = kind === 'rotl' || kind === 'rotr';
    c.width = rot ? H : W; c.height = rot ? W : H;
    const x = c.getContext('2d');
    if (kind === 'rotr') { x.translate(c.width, 0); x.rotate(Math.PI / 2); }
    if (kind === 'rotl') { x.translate(0, c.height); x.rotate(-Math.PI / 2); }
    if (kind === 'fliph') { x.translate(W, 0); x.scale(-1, 1); }
    if (kind === 'flipv') { x.translate(0, H); x.scale(1, -1); }
    x.drawImage(src, 0, 0);
    const old = sel;
    setSource(c);
    if (kind === 'fliph') sel = { ...old, x: W - old.x - old.w };
    if (kind === 'flipv') sel = { ...old, y: H - old.y - old.h };
    layout();
  }

  function setRatio(r) {
    ratio = r;
    sel = fullSel();
    draw();
  }

  // ----- pointer interaction -----
  const toImg = (e) => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / scale, (e.clientY - b.top) / scale]; };
  cv.addEventListener('pointerdown', (e) => {
    if (!src) return;
    e.preventDefault();
    cv.setPointerCapture(e.pointerId);
    const [ix, iy] = toImg(e);
    const h = hit(ix, iy);
    const { x, y, w, h: hh } = sel;
    const opposite = { nw: [x + w, y + hh], ne: [x, y + hh], sw: [x + w, y], se: [x, y] };
    const coversAll = sel.w >= W - 1 && sel.h >= H - 1; // nothing to move: draw a new box instead
    if (h === 'move' && !coversAll) drag = { mode: 'move', ix, iy, orig: { ...sel } };
    else if (opposite[h]) drag = { mode: 'corner', ax: opposite[h][0], ay: opposite[h][1] };
    else if (h && h !== 'move') drag = { mode: 'edge', edge: h, orig: { ...sel } };
    else { const ax = clamp(ix, 0, W), ay = clamp(iy, 0, H); drag = { mode: 'corner', ax, ay, fresh: true, prev: { ...sel } }; }
  });
  cv.addEventListener('pointermove', (e) => {
    if (!src) return;
    const [ix, iy] = toImg(e);
    if (!drag) { cv.style.cursor = CURSORS[hit(ix, iy)] || 'crosshair'; return; }
    if (drag.mode === 'move') {
      sel.x = clamp(drag.orig.x + ix - drag.ix, 0, W - drag.orig.w);
      sel.y = clamp(drag.orig.y + iy - drag.iy, 0, H - drag.orig.h);
    } else if (drag.mode === 'corner') {
      sel = fromAnchor(drag.ax, drag.ay, ix, iy);
    } else {
      const o = drag.orig, px = clamp(ix, 0, W), py = clamp(iy, 0, H);
      if (drag.edge === 'e' || drag.edge === 'w') {
        const fixed = drag.edge === 'e' ? o.x : o.x + o.w;
        sel = { ...sel, x: Math.min(fixed, px), w: Math.abs(px - fixed) };
      } else {
        const fixed = drag.edge === 's' ? o.y : o.y + o.h;
        sel = { ...sel, y: Math.min(fixed, py), h: Math.abs(py - fixed) };
      }
    }
    draw();
  });
  const end = () => {
    if (!drag) return;
    // A click without a drag should not leave a zero-size box behind.
    if (sel.w < 2 || sel.h < 2) sel = drag.prev || fullSel();
    drag = null;
    draw();
  };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 10 : 1;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d) return;
    e.preventDefault();
    sel.x = clamp(sel.x + d[0], 0, W - sel.w);
    sel.y = clamp(sel.y + d[1], 0, H - sel.h);
    draw();
  });

  // ----- numeric inputs -----
  root.querySelectorAll('#sx,#sy,#sw,#sh').forEach((inp) => inp.addEventListener('change', () => {
    let x = +$('#sx', root).value || 0, y = +$('#sy', root).value || 0, w = +$('#sw', root).value || 1, h = +$('#sh', root).value || 1;
    if (ratio) { if (inp.id === 'sh') w = h * ratio; else h = w / ratio; }
    w = clamp(w, 1, W); h = clamp(h, 1, H);
    if (ratio) { if (w / ratio > H) w = H * ratio; h = w / ratio; }
    sel = { x: clamp(x, 0, W - w), y: clamp(y, 0, H - h), w, h };
    draw();
  }));

  // ----- buttons -----
  const updateQ = () => {
    const lossy = $('#fmt', root).value !== 'image/png';
    $('#qwrap', root).style.display = lossy ? '' : 'none';
    $('#qv', root).textContent = $('#q', root).value;
  };
  $('#fmt', root).addEventListener('change', () => { updateQ(); draw(); });
  $('#q', root).addEventListener('input', updateQ);
  $('#custom', root).addEventListener('change', (e) => {
    const m = e.target.value.match(/^\s*(\d+(?:\.\d+)?)\s*[:x/]\s*(\d+(?:\.\d+)?)\s*$/);
    if (!m) { if (e.target.value) toast('Use a ratio like 5:4', 'warn'); return; }
    root.querySelectorAll('#ratios button').forEach((b) => b.classList.remove('on'));
    setRatio(+m[1] / +m[2]);
  });

  root.addEventListener('click', async (e) => {
    const r = e.target.closest('[data-r]');
    if (r) {
      root.querySelectorAll('#ratios button').forEach((b) => b.classList.toggle('on', b === r));
      $('#custom', root).value = '';
      setRatio(RATIOS[+r.dataset.r][1]);
    }
    const s = e.target.closest('[data-s]');
    if (s) {
      shape = s.dataset.s;
      root.querySelectorAll('#shape button').forEach((b) => b.classList.toggle('on', b === s));
      if (shape === 'circle' && $('#fmt', root).value === 'image/jpeg') { $('#fmt', root).value = 'image/png'; updateQ(); toast('Switched to PNG to keep the corners transparent'); }
      draw();
    }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (!a) return;
    if (['rotl', 'rotr', 'fliph', 'flipv'].includes(a)) transform(a);
    if (a === 'all') { sel = fullSel(); draw(); }
    if (a === 'new') { $('#editor', root).hidden = true; $('#dz', root).hidden = false; src = null; }
    if (a === 'save') {
      const type = $('#fmt', root).value;
      const blob = await canvasToBlob(output(), type, +$('#q', root).value / 100);
      download(blob, `${name}-cropped.${extFor(type)}`);
      toast(`Saved ${formatBytes(blob.size)}`);
    }
  });

  const ro = new ResizeObserver(() => layout());
  ro.observe($('#wrap', root));
  const stop = dropZone($('#dz', root), { label: 'Drop an image to crop', onFiles: ([f]) => open(f) });
  return () => { stop(); ro.disconnect(); };
}
