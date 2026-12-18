import { $, copyText, download, readFile, formatBytes, dropZone } from '../ui.js';

export function bytesToB64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
export function b64ToBytes(s) {
  s = s.replace(/^data:[^,]*,/, '').replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export default function (root) {
  root.innerHTML = `
    <div class="toolbar">
      <button class="btn primary" data-a="enc">Encode ↓</button>
      <button class="btn primary" data-a="dec">Decode ↑</button>
      <label><input type="checkbox" id="urlsafe"> URL-safe (- _ no padding)</label>
      <label><input type="checkbox" id="live" checked> Live encode</label>
    </div>
    <div id="err"></div>
    <div class="pane">
      <div class="pane-h">Text <span class="spacer"></span><button class="btn sm" data-copy="#t">Copy</button></div>
      <textarea id="t" class="code" spellcheck="false" placeholder="Plain text (UTF-8)">Hello, world! 👋</textarea>
    </div>
    <div class="pane" style="margin-top:.75rem">
      <div class="pane-h">Base64 <span id="len" class="muted" style="font-weight:400"></span><span class="spacer"></span>
        <button class="btn sm" data-copy="#b">Copy</button>
        <button class="btn sm" data-a="dlbin" title="Decode Base64 and save the bytes as a file">Save as file</button>
      </div>
      <textarea id="b" class="code" spellcheck="false" placeholder="SGVsbG8="></textarea>
    </div>
    <h3 style="margin-top:1.5rem">File → Base64</h3>
    <div id="dz" class="compact"></div>
    <div id="fileinfo" class="muted" style="margin-top:.5rem"></div>`;

  const t = $('#t', root), b = $('#b', root), err = $('#err', root);
  const showErr = (m) => (err.innerHTML = m ? `<div class="error" style="margin-bottom:.75rem">${m}</div>` : '');
  const urlsafe = () => $('#urlsafe', root).checked;
  const fmt = (s) => (urlsafe() ? s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : s);
  const len = () => ($('#len', root).textContent = b.value ? `${b.value.length} chars` : '');

  function enc() { showErr(); b.value = fmt(bytesToB64(new TextEncoder().encode(t.value))); len(); }
  function dec() {
    showErr();
    try { t.value = new TextDecoder('utf-8', { fatal: true }).decode(b64ToBytes(b.value)); }
    catch (e) { showErr(e.name === 'TypeError' ? 'Decoded bytes are not valid UTF-8 text. It may be a binary file — use “Save as file”.' : 'Invalid Base64: ' + e.message); }
    len();
  }

  t.addEventListener('input', () => $('#live', root).checked && enc());
  $('#urlsafe', root).addEventListener('change', enc);
  root.addEventListener('click', (e) => {
    const c = e.target.closest('[data-copy]');
    if (c) return copyText($(c.dataset.copy, root).value);
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'enc') enc();
    if (a === 'dec') dec();
    if (a === 'dlbin') { try { download(new Blob([b64ToBytes(b.value)]), 'decoded.bin'); } catch (e) { showErr('Invalid Base64: ' + e.message); } }
  });

  const stop = dropZone($('#dz', root), {
    accept: '', label: 'Drop any file to encode it',
    onFiles: async ([f]) => {
      const bytes = new Uint8Array(await readFile(f, 'arrayBuffer'));
      const raw = bytesToB64(bytes);
      $('#live', root).checked = false;
      b.value = fmt(raw);
      t.value = '';
      len();
      $('#fileinfo', root).innerHTML = `<strong></strong> · ${formatBytes(f.size)} → ${formatBytes(raw.length)} of Base64 · <a href="#" id="asuri">Copy as data URI</a>`;
      $('#fileinfo strong', root).textContent = f.name;
      $('#asuri', root).onclick = (ev) => { ev.preventDefault(); copyText(`data:${f.type || 'application/octet-stream'};base64,${raw}`); };
    },
  });
  enc();
  return stop;
}
