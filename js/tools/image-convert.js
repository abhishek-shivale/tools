import { $, dropZone, loadImage, download, canvasToBlob, formatOptions, extFor, baseName, formatBytes, renderTo, escapeHtml } from '../ui.js';

export default function (root) {
  root.innerHTML = `
    <div class="panel">
      <div class="row">
        <label>Convert to <select id="fmt">${formatOptions('image/webp')}</select></label>
        <label id="qwrap">Quality <input type="range" id="q" min="10" max="100" value="80"> <span id="qv">80</span>%</label>
        <label>Max width/height <input type="number" id="max" min="16" placeholder="none" style="width:7em"> px</label>
      </div>
      <p class="muted" style="margin:0;font-size:.85rem">Tip: WebP at 75–85% quality is usually much smaller than JPEG or PNG with no visible difference. PNG is lossless, so the quality slider does not apply to it.</p>
    </div>
    <div id="dz" style="margin-top:1rem"></div>
    <div id="list" style="margin-top:1rem"></div>`;

  const results = [];
  const updateQ = () => { $('#qwrap', root).style.display = $('#fmt', root).value === 'image/png' ? 'none' : ''; $('#qv', root).textContent = $('#q', root).value; };
  $('#fmt', root).addEventListener('change', updateQ);
  $('#q', root).addEventListener('input', updateQ);
  updateQ();

  function renderList() {
    if (!results.length) { $('#list', root).innerHTML = ''; return; }
    const before = results.reduce((s, r) => s + r.file.size, 0), after = results.reduce((s, r) => s + (r.blob?.size || 0), 0);
    $('#list', root).innerHTML = `
      <div class="row"><strong>${results.length} image${results.length > 1 ? 's' : ''}</strong>
        <span class="muted">${formatBytes(before)} → ${formatBytes(after)} (${before ? Math.round((1 - after / before) * 100) : 0}% smaller)</span>
        <span class="spacer"></span><button class="btn primary" data-a="all">Download all</button><button class="btn" data-a="clear">Clear</button></div>
      <div class="table-wrap" style="max-height:none"><table class="data">
        <tr><th></th><th>File</th><th>Size</th><th>Result</th><th>Change</th><th></th></tr>
        ${results.map((r, i) => {
          if (r.error) return `<tr><td></td><td>${escapeHtml(r.file.name)}</td><td colspan="4" class="status err">${escapeHtml(r.error)}</td></tr>`;
          if (!r.blob) return `<tr><td></td><td>${escapeHtml(r.file.name)}</td><td colspan="4" class="muted">Working…</td></tr>`;
          const pct = Math.round((1 - r.blob.size / r.file.size) * 100);
          return `<tr>
            <td><img src="${r.thumb}" alt="" style="width:48px;height:48px;object-fit:cover;border-radius:4px"></td>
            <td>${escapeHtml(r.file.name)}<div class="muted">${r.w} × ${r.h}</div></td>
            <td>${formatBytes(r.file.size)}</td>
            <td>${formatBytes(r.blob.size)}</td>
            <td class="status ${pct >= 0 ? 'ok' : 'err'}">${pct >= 0 ? '−' + pct : '+' + -pct}%${pct < 0 ? '<div class="muted" style="font-weight:400">Bigger than original</div>' : ''}</td>
            <td><button class="btn sm" data-i="${i}">Download</button></td></tr>`;
        }).join('')}
      </table></div>`;
  }

  async function process(file) {
    const r = { file };
    results.push(r);
    renderList();
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      let w = img.naturalWidth, h = img.naturalHeight;
      const max = +$('#max', root).value;
      if (max > 0 && Math.max(w, h) > max) { const k = max / Math.max(w, h); w = Math.round(w * k); h = Math.round(h * k); }
      const type = $('#fmt', root).value;
      const canvas = renderTo(img, w, h, type);
      r.blob = await canvasToBlob(canvas, type, +$('#q', root).value / 100);
      r.name = `${baseName(file.name)}.${extFor(type)}`;
      r.w = w; r.h = h;
      r.thumb = renderTo(canvas, 96, Math.max(1, Math.round(96 * h / w))).toDataURL('image/jpeg', 0.7);
    } catch (e) { r.error = e.message; }
    finally { URL.revokeObjectURL(url); }
    renderList();
  }

  root.addEventListener('click', async (e) => {
    const i = e.target.closest('[data-i]');
    if (i) { const r = results[+i.dataset.i]; download(r.blob, r.name); }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'clear') { results.length = 0; renderList(); }
    if (a === 'all') {
      // Browsers may ask once to allow multiple downloads.
      for (const r of results.filter((x) => x.blob)) { download(r.blob, r.name); await new Promise((res) => setTimeout(res, 250)); }
    }
  });

  return dropZone($('#dz', root), {
    multiple: true, label: 'Drop images here (as many as you like)',
    onFiles: async (files) => { for (const f of files) await process(f); },
  });
}
