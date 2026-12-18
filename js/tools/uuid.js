import { $, copyText, download } from '../ui.js';

const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const fmt = (h) => `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;

function v4() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  return fmt(hex(b));
}
// v7: 48-bit Unix ms timestamp + random bits, so IDs sort by creation time.
function v7() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  let ms = Date.now();
  for (let i = 5; i >= 0; i--) { b[i] = ms % 256; ms = Math.floor(ms / 256); }
  b[6] = (b[6] & 0x0f) | 0x70; b[8] = (b[8] & 0x3f) | 0x80;
  return fmt(hex(b));
}

export default function (root) {
  root.innerHTML = `
    <div class="toolbar">
      <span class="seg" id="ver"><button class="on" data-v="4">v4 (random)</button><button data-v="7">v7 (time-ordered)</button></span>
      <label>How many <input type="number" id="n" min="1" max="10000" value="5"></label>
      <label><input type="checkbox" id="up"> Uppercase</label>
      <label><input type="checkbox" id="nh"> No hyphens</label>
      <label><input type="checkbox" id="br"> {braces}</label>
      <button class="btn primary" data-a="gen">Generate</button>
    </div>
    <div class="pane"><div class="pane-h"><span id="cnt"></span><span class="spacer"></span>
      <button class="btn sm" data-a="copy">Copy all</button><button class="btn sm" data-a="dl">Download .txt</button></div>
      <textarea id="out" class="code tall" readonly spellcheck="false"></textarea></div>`;
  let ver = '4';
  const out = $('#out', root);

  function gen() {
    const n = Math.min(10000, Math.max(1, +$('#n', root).value || 1));
    const f = ver === '7' ? v7 : v4;
    out.value = Array.from({ length: n }, () => {
      let u = f();
      if ($('#nh', root).checked) u = u.replace(/-/g, '');
      if ($('#up', root).checked) u = u.toUpperCase();
      if ($('#br', root).checked) u = `{${u}}`;
      return u;
    }).join('\n');
    $('#cnt', root).textContent = `${n} UUID${n > 1 ? 's' : ''} (v${ver})`;
  }

  root.addEventListener('click', (e) => {
    const v = e.target.closest('[data-v]');
    if (v) { ver = v.dataset.v; root.querySelectorAll('#ver button').forEach((b) => b.classList.toggle('on', b === v)); gen(); }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'gen') gen();
    if (a === 'copy') copyText(out.value);
    if (a === 'dl') download(out.value, 'uuids.txt');
  });
  root.querySelectorAll('input').forEach((i) => i.addEventListener('change', gen));
  gen();
}
