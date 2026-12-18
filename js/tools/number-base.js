import { $, copyText, escapeHtml } from '../ui.js';

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';

// BigInt parsing in any base, so very large numbers stay exact.
function parse(str, base) {
  let s = str.trim().toLowerCase().replace(/[\s_]/g, '');
  let neg = false;
  if (s.startsWith('-')) { neg = true; s = s.slice(1); }
  if (base === 16) s = s.replace(/^0x/, '');
  if (base === 2) s = s.replace(/^0b/, '');
  if (base === 8) s = s.replace(/^0o/, '');
  if (!s) return null;
  let n = 0n;
  const B = BigInt(base);
  for (const ch of s) {
    const d = DIGITS.indexOf(ch);
    if (d < 0 || d >= base) throw new Error(`“${ch}” is not a valid base-${base} digit`);
    n = n * B + BigInt(d);
  }
  return neg ? -n : n;
}

const group = (s, size, sep = ' ') => s.replace(new RegExp(`\\B(?=(.{${size}})+$)`, 'g'), sep);

export default function (root) {
  root.innerHTML = `
    <div class="row">
      <input id="in" class="code" style="flex:1;font-size:1.1rem" value="255" spellcheck="false">
      <label>Input base <select id="base">
        <option value="10" selected>Decimal (10)</option><option value="16">Hex (16)</option><option value="2">Binary (2)</option><option value="8">Octal (8)</option>
        ${Array.from({ length: 35 }, (_, i) => i + 2).filter((b) => ![2, 8, 10, 16].includes(b)).map((b) => `<option value="${b}">Base ${b}</option>`).join('')}
      </select></label>
    </div>
    <div id="err"></div>
    <div class="kv" id="out"></div>
    <div class="row" style="margin-top:1rem"><label>Custom base <input type="number" id="cb" min="2" max="36" value="36"></label><span class="v code" id="cbo" style="flex:1;background:var(--panel-2);padding:.35rem .55rem;border-radius:6px"></span></div>
    <label style="margin-top:.5rem;display:inline-flex;gap:.4rem"><input type="checkbox" id="grp" checked> Group digits</label>`;

  function run() {
    const out = $('#out', root), err = $('#err', root);
    err.innerHTML = '';
    let n;
    try { n = parse($('#in', root).value, +$('#base', root).value); }
    catch (e) { err.innerHTML = `<div class="error" style="margin-bottom:.75rem">${escapeHtml(e.message)}</div>`; out.innerHTML = ''; return; }
    if (n === null) { out.innerHTML = ''; $('#cbo', root).textContent = ''; return; }
    const g = $('#grp', root).checked;
    const sign = n < 0n ? '-' : '', a = n < 0n ? -n : n;
    const rows = [
      ['Decimal', sign + (g ? group(a.toString(10), 3, ',') : a.toString(10))],
      ['Hexadecimal', sign + (g ? group(a.toString(16).toUpperCase(), 4) : a.toString(16).toUpperCase())],
      ['Binary', sign + (g ? group(a.toString(2), 4) : a.toString(2))],
      ['Octal', sign + a.toString(8)],
      ['Base 32', sign + a.toString(32)],
      ['Base 36', sign + a.toString(36)],
      ['Bits needed', String(a.toString(2).length)],
    ];
    out.innerHTML = rows.map(([k, v]) => `<span class="k">${k}</span><span class="v">${escapeHtml(v)}</span><button class="btn sm" data-val="${escapeHtml(v.replace(/[ ,]/g, ''))}">Copy</button>`).join('');
    const cb = Math.max(2, Math.min(36, +$('#cb', root).value || 36));
    $('#cbo', root).textContent = sign + a.toString(cb);
  }
  root.addEventListener('input', run);
  root.addEventListener('click', (e) => { const v = e.target.closest('[data-val]'); if (v) copyText(v.dataset.val); });
  run();
}
