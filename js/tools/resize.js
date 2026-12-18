import { $, dropZone, loadImage, download, canvasToBlob, formatOptions, extFor, baseName, formatBytes, renderTo, toast } from '../ui.js';

export default function (root) {
  root.innerHTML = `
    <div id="dz"></div>
    <div id="editor" hidden>
      <div class="grid2">
        <div class="panel">
          <div class="muted" id="orig" style="margin-bottom:.75rem"></div>
          <div class="row">
            <label>Width <input type="number" id="w" min="1" max="20000"></label>
            <button class="btn sm" id="lock" title="Keep aspect ratio" aria-pressed="true">🔗</button>
            <label>Height <input type="number" id="h" min="1" max="20000"></label>
            <span class="muted">px</span>
          </div>
          <div class="row">
            <span class="label">Scale</span>
            ${[10, 25, 50, 75, 150, 200].map((p) => `<button class="btn sm" data-p="${p}">${p}%</button>`).join('')}
          </div>
          <div class="row">
            <span class="label">Fit width</span>
            ${[320, 640, 1080, 1280, 1920, 3840].map((p) => `<button class="btn sm" data-fw="${p}">${p}</button>`).join('')}
          </div>
          <div class="row">
            <label>Format <select id="fmt">${formatOptions('image/png')}</select></label>
            <label id="qwrap">Quality <input type="range" id="q" min="10" max="100" value="88"> <span id="qv">88</span>%</label>
          </div>
          <div class="row">
            <button class="btn primary" data-a="save">Resize & download</button>
            <button class="btn" data-a="new">Open another image</button>
          </div>
          <div id="result" class="muted"></div>
        </div>
        <div class="pane"><div class="pane-h">Preview</div><img id="pv" class="preview-img" alt="Preview"></div>
      </div>
    </div>`;

  let img = null, file = null, locked = true;
  const w = $('#w', root), h = $('#h', root);
  const ar = () => img.naturalWidth / img.naturalHeight;
  const setW = (v) => { w.value = Math.max(1, Math.round(v)); if (locked) h.value = Math.max(1, Math.round(v / ar())); };

  async function open(f) {
    const url = URL.createObjectURL(f);
    try {
      img = await loadImage(url);
      file = f;
      $('#pv', root).src = url;
      $('#orig', root).textContent = `Original: ${img.naturalWidth} × ${img.naturalHeight} px · ${formatBytes(f.size)}`;
      w.value = img.naturalWidth; h.value = img.naturalHeight;
      if (f.type === 'image/jpeg' || f.type === 'image/webp') $('#fmt', root).value = f.type;
      updateQ();
      $('#dz', root).hidden = true; $('#editor', root).hidden = false;
      $('#result', root).textContent = '';
    } catch (e) { toast(e.message, 'err'); }
  }

  const updateQ = () => { $('#qwrap', root).style.display = $('#fmt', root).value === 'image/png' ? 'none' : ''; $('#qv', root).textContent = $('#q', root).value; };
  $('#fmt', root).addEventListener('change', updateQ);
  $('#q', root).addEventListener('input', updateQ);
  w.addEventListener('input', () => locked && w.value && (h.value = Math.max(1, Math.round(w.value / ar()))));
  h.addEventListener('input', () => locked && h.value && (w.value = Math.max(1, Math.round(h.value * ar()))));

  root.addEventListener('click', async (e) => {
    if (e.target.closest('#lock')) {
      locked = !locked;
      $('#lock', root).textContent = locked ? '🔗' : '⛓️‍💥';
      $('#lock', root).setAttribute('aria-pressed', locked);
      if (locked) setW(+w.value);
    }
    const p = e.target.closest('[data-p]');
    if (p) { locked = true; $('#lock', root).textContent = '🔗'; setW(img.naturalWidth * p.dataset.p / 100); }
    const fw = e.target.closest('[data-fw]');
    if (fw) { locked = true; $('#lock', root).textContent = '🔗'; setW(+fw.dataset.fw); }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'new') { $('#editor', root).hidden = true; $('#dz', root).hidden = false; }
    if (a === 'save') {
      const W = +w.value, H = +h.value;
      if (!(W > 0 && H > 0) || W * H > 268e6) return toast('Pick a size between 1 and ~16000 px per side', 'warn');
      const type = $('#fmt', root).value;
      const blob = await canvasToBlob(renderTo(img, W, H, type), type, +$('#q', root).value / 100);
      download(blob, `${baseName(file.name)}-${W}x${H}.${extFor(type)}`);
      $('#result', root).textContent = `Saved ${W} × ${H} px · ${formatBytes(blob.size)} (was ${formatBytes(file.size)})`;
    }
  });

  return dropZone($('#dz', root), { label: 'Drop an image to resize', onFiles: ([f]) => open(f) });
}
