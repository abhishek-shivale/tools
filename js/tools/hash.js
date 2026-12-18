import { $, copyText, readFile, dropZone, formatBytes, escapeHtml } from '../ui.js';

// Compact MD5 (RFC 1321). Web Crypto does not offer MD5, so it is implemented here.
function md5(bytes) {
  const K = new Uint32Array(64), S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0;
  const len = bytes.length, padLen = ((len + 8) >>> 6 << 6) + 64;
  const buf = new Uint8Array(padLen);
  buf.set(bytes); buf[len] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(padLen - 8, (len * 8) >>> 0, true);
  dv.setUint32(padLen - 4, Math.floor(len / 0x20000000), true);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  const M = new Uint32Array(16);
  for (let off = 0; off < padLen; off += 64) {
    for (let i = 0; i < 16; i++) M[i] = dv.getUint32(off + i * 4, true);
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      F = (F + A + K[i] + M[g]) >>> 0;
      A = D; D = C; C = B;
      const s = S[(i >> 4) * 4 + (i % 4)];
      B = (B + ((F << s) | (F >>> (32 - s)))) >>> 0;
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
  }
  const out = new Uint8Array(16), ov = new DataView(out.buffer);
  [a0, b0, c0, d0].forEach((w, i) => ov.setUint32(i * 4, w, true));
  return out;
}

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const ALGOS = ['MD5', 'SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];

async function digest(algo, bytes, key) {
  if (algo === 'MD5') return key ? null : md5(bytes);
  if (key) {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: algo }, false, ['sign']);
    return crypto.subtle.sign('HMAC', k, bytes);
  }
  return crypto.subtle.digest(algo, bytes);
}

export default function (root) {
  root.innerHTML = `
    <div class="pane"><div class="pane-h">Text</div><textarea id="t" class="code" spellcheck="false" style="min-height:120px">hello world</textarea></div>
    <div class="row" style="margin-top:.5rem">
      <label>HMAC key <input id="key" type="text" placeholder="(optional)" style="width:16em"></label>
      <label><input type="checkbox" id="upper"> Uppercase</label>
      <label><input type="checkbox" id="b64"> Base64 output</label>
    </div>
    <div id="dz" class="compact"></div>
    <div id="src" class="muted" style="margin:.5rem 0 1rem"></div>
    <div class="kv" id="out"></div>
    <div class="row" style="margin-top:1rem">
      <input id="cmp" class="code" style="flex:1" placeholder="Paste an expected hash to compare…">
      <span id="cmpres"></span>
    </div>`;

  const t = $('#t', root);
  let fileBytes = null, results = {};

  async function run() {
    if (!crypto.subtle) { $('#out', root).innerHTML = '<div class="error">Hashing needs a secure (https) page.</div>'; return; }
    const bytes = fileBytes || new TextEncoder().encode(t.value);
    const key = $('#key', root).value;
    results = {};
    for (const a of ALGOS) {
      const d = await digest(a, bytes, key);
      if (!d) { results[a] = null; continue; }
      let s = $('#b64', root).checked ? btoa(String.fromCharCode(...new Uint8Array(d))) : hex(d);
      if ($('#upper', root).checked && !$('#b64', root).checked) s = s.toUpperCase();
      results[a] = s;
    }
    $('#out', root).innerHTML = ALGOS.map((a) => `<span class="k">${key && a !== 'MD5' ? 'HMAC-' : ''}${a}</span><span class="v">${results[a] ? escapeHtml(results[a]) : '<span class="muted">n/a with HMAC</span>'}</span><button class="btn sm" data-algo="${a}" ${results[a] ? '' : 'disabled'}>Copy</button>`).join('');
    compare();
  }
  function compare() {
    const v = $('#cmp', root).value.trim().toLowerCase();
    const el = $('#cmpres', root);
    if (!v) { el.textContent = ''; return; }
    const hit = Object.entries(results).find(([, r]) => r && r.toLowerCase() === v);
    el.className = 'status ' + (hit ? 'ok' : 'err');
    el.textContent = hit ? `✓ Matches ${hit[0]}` : '✗ No match';
  }

  t.addEventListener('input', () => { fileBytes = null; $('#src', root).textContent = ''; run(); });
  ['#key', '#upper', '#b64'].forEach((s) => $(s, root).addEventListener('input', run));
  $('#cmp', root).addEventListener('input', compare);
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-algo]'); if (b) copyText(results[b.dataset.algo]); });
  const stop = dropZone($('#dz', root), {
    accept: '', label: 'Or drop a file to hash it',
    onFiles: async ([f]) => {
      fileBytes = new Uint8Array(await readFile(f, 'arrayBuffer'));
      $('#src', root).innerHTML = `Hashing file <strong></strong> (${formatBytes(f.size)}) — type in the text box to switch back.`;
      $('#src strong', root).textContent = f.name;
      run();
    },
  });
  run();
  return stop;
}
