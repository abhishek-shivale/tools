// Small shared helpers used by every tool. No dependencies.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

let toastTimer;
export function toast(msg, kind = 'ok') {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.className = 'show ' + kind;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.className = ''), 1800);
}

export async function copyText(text) {
  if (text == null || text === '') return toast('Nothing to copy', 'warn');
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const t = document.createElement('textarea');
    t.value = text;
    document.body.appendChild(t);
    t.select();
    document.execCommand('copy');
    t.remove();
  }
  toast('Copied to clipboard');
}

export function download(data, filename, type = 'text/plain') {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function readFile(file, as = 'text') {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    if (as === 'dataURL') r.readAsDataURL(file);
    else if (as === 'arrayBuffer') r.readAsArrayBuffer(file);
    else r.readAsText(file);
  });
}

export function formatBytes(n) {
  if (!Number.isFinite(n)) return '—';
  if (n < 1024) return n + ' B';
  const u = ['KB', 'MB', 'GB'];
  let i = -1;
  do { n /= 1024; i++; } while (n >= 1024 && i < u.length - 1);
  return n.toFixed(n < 10 ? 2 : 1) + ' ' + u[i];
}

export function debounce(fn, ms = 200) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

// Wire up any element with data-copy="#selector" to copy that element's value/text.
export function wireCopyButtons(root) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    const target = root.querySelector(b.dataset.copy);
    if (target) copyText('value' in target ? target.value : target.textContent);
  });
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load that image'));
    img.src = src;
  });
}

/**
 * A drop zone that accepts files by click, drag & drop, or paste (Ctrl+V).
 * onFiles receives an array of File objects. Returns a cleanup function.
 */
export function dropZone(el, { accept = 'image/*', multiple = false, onFiles, label } = {}) {
  el.classList.add('drop');
  el.tabIndex = 0;
  el.innerHTML = `
    <div class="drop-inner">
      <div class="drop-icon" aria-hidden="true">⬆</div>
      <div><strong>${label || (multiple ? 'Drop files here' : 'Drop a file here')}</strong></div>
      <div class="muted">or click to choose · or paste with Ctrl/⌘ + V</div>
    </div>
    <input type="file" hidden ${accept ? `accept="${accept}"` : ''} ${multiple ? 'multiple' : ''}>`;
  const input = el.querySelector('input');
  const take = (list) => {
    let files = [...list];
    if (accept === 'image/*') files = files.filter((f) => f.type.startsWith('image/'));
    if (!files.length) return toast('That file type is not supported here', 'warn');
    onFiles(multiple ? files : [files[0]]);
  };
  el.addEventListener('click', () => input.click());
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  input.addEventListener('change', () => { if (input.files.length) take(input.files); input.value = ''; });
  el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('over'); });
  el.addEventListener('dragleave', () => el.classList.remove('over'));
  el.addEventListener('drop', (e) => { e.preventDefault(); el.classList.remove('over'); take(e.dataTransfer.files); });
  const onPaste = (e) => {
    const files = [...(e.clipboardData?.files || [])];
    if (files.length && !/^(TEXTAREA|INPUT)$/.test(document.activeElement?.tagName)) { e.preventDefault(); take(files); }
  };
  document.addEventListener('paste', onPaste);
  return () => document.removeEventListener('paste', onPaste);
}

export function canvasToBlob(canvas, type = 'image/png', quality = 0.92) {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Export failed'))), type, quality));
}

export const IMAGE_FORMATS = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  const ok = (t) => c.toDataURL(t).startsWith('data:' + t);
  const list = [['image/png', 'PNG', 'png'], ['image/jpeg', 'JPEG', 'jpg'], ['image/webp', 'WebP', 'webp'], ['image/avif', 'AVIF', 'avif']];
  return list.filter(([t]) => t === 'image/png' || ok(t)).map(([type, label, ext]) => ({ type, label, ext }));
})();

export function formatOptions(selected = 'image/png') {
  return IMAGE_FORMATS.map((f) => `<option value="${f.type}" ${f.type === selected ? 'selected' : ''}>${f.label}</option>`).join('');
}

export function extFor(type) {
  return (IMAGE_FORMATS.find((f) => f.type === type) || { ext: 'png' }).ext;
}

export function baseName(name = 'image') {
  return name.replace(/\.[^.]+$/, '') || 'image';
}

/**
 * Draw `source` (image or canvas) at w×h with good quality. Big downscales are done in
 * halving steps, which avoids the jagged result a single drawImage gives. JPEG has no
 * transparency, so transparent pixels get a white background for that format.
 */
export function renderTo(source, w, h, type = 'image/png', crop = null) {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  let sx = 0, sy = 0, sw = source.naturalWidth || source.width, sh = source.naturalHeight || source.height;
  if (crop) ({ x: sx, y: sy, w: sw, h: sh } = crop);
  let cur = source;
  while (sw / 2 >= w && sh / 2 >= h) {
    const c = document.createElement('canvas');
    c.width = Math.round(sw / 2); c.height = Math.round(sh / 2);
    const cx = c.getContext('2d');
    cx.imageSmoothingQuality = 'high';
    cx.drawImage(cur, sx, sy, sw, sh, 0, 0, c.width, c.height);
    cur = c; sx = 0; sy = 0; sw = c.width; sh = c.height;
  }
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const ctx = out.getContext('2d');
  if (type === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(cur, sx, sy, sw, sh, 0, 0, w, h);
  return out;
}
