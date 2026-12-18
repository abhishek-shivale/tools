import { $, dropZone, readFile, copyText, download, formatBytes, loadImage, escapeHtml } from '../ui.js';
import { b64ToBytes } from './base64.js';

export default function (root) {
  root.innerHTML = `
    <h3>Image → Base64</h3>
    <div id="dz" class="compact"></div>
    <div id="out" style="margin-top:1rem"></div>
    <h3 style="margin-top:2rem">Base64 → Image</h3>
    <textarea id="in" class="code" spellcheck="false" placeholder="Paste a data:image/…;base64,… URI or raw Base64" style="min-height:110px"></textarea>
    <div id="back" style="margin-top:.75rem"></div>`;

  async function encode(f) {
    const uri = await readFile(f, 'dataURL');
    const img = await loadImage(uri).catch(() => null);
    const snippets = [
      ['Data URI', uri],
      ['HTML', `<img src="${uri}" alt="">`],
      ['CSS', `background-image: url("${uri}");`],
      ['Markdown', `![image](${uri})`],
      ['Base64 only', uri.split(',')[1]],
    ];
    $('#out', root).innerHTML = `
      <div class="row"><img src="${uri}" class="preview-img" style="max-height:140px" alt="">
        <div class="muted"><strong></strong><br>${img ? `${img.naturalWidth} × ${img.naturalHeight} px · ` : ''}${formatBytes(f.size)} → ${formatBytes(uri.length)} as text
        ${uri.length > 100000 ? '<br><span class="status err">Large images make pages slow when inlined; a regular file is usually better.</span>' : ''}</div></div>
      ${snippets.map(([k, v], i) => `<div class="pane" style="margin-top:.6rem"><div class="pane-h">${k}<span class="spacer"></span><button class="btn sm" data-i="${i}">Copy</button></div>
        <textarea class="code" readonly style="min-height:60px;height:60px">${escapeHtml(v.length > 4000 ? v.slice(0, 4000) + '… (truncated in view — Copy gets all of it)' : v)}</textarea></div>`).join('')}`;
    $('#out strong', root).textContent = f.name;
    $('#out', root).onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) copyText(snippets[+b.dataset.i][1]); };
  }

  async function decode() {
    const back = $('#back', root);
    let raw = $('#in', root).value.trim();
    if (!raw) { back.innerHTML = ''; return; }
    let mime = (raw.match(/^data:([^;,]+)/) || [])[1];
    try {
      const bytes = b64ToBytes(raw);
      if (!mime) {
        const sig = [...bytes.slice(0, 12)];
        mime = sig[0] === 0x89 ? 'image/png' : sig[0] === 0xff ? 'image/jpeg' : sig[0] === 0x47 ? 'image/gif' : sig[8] === 0x57 ? 'image/webp' : sig[0] === 0x3c ? 'image/svg+xml' : 'image/png';
      }
      const blob = new Blob([bytes], { type: mime });
      const url = URL.createObjectURL(blob);
      const img = await loadImage(url);
      back.innerHTML = `<img src="${url}" class="preview-img" alt="Decoded image"><div class="row" style="margin-top:.5rem"><span class="muted">${img.naturalWidth} × ${img.naturalHeight} px · ${mime} · ${formatBytes(blob.size)}</span><button class="btn primary" id="dl">Download</button></div>`;
      $('#dl', root).onclick = () => download(blob, 'image.' + (mime.split('/')[1] || 'png').replace('svg+xml', 'svg').replace('jpeg', 'jpg'));
    } catch { back.innerHTML = '<div class="error">That does not decode to an image.</div>'; }
  }
  $('#in', root).addEventListener('input', decode);
  return dropZone($('#dz', root), { label: 'Drop an image to convert it to Base64', onFiles: ([f]) => encode(f) });
}
