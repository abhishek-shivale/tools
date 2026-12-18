import { $, copyText } from '../ui.js';

const BASIC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const NAMED = { '©': '&copy;', '®': '&reg;', '™': '&trade;', '€': '&euro;', '£': '&pound;', '¥': '&yen;', '°': '&deg;', '±': '&plusmn;', '×': '&times;', '÷': '&divide;', '…': '&hellip;', '—': '&mdash;', '–': '&ndash;', '\u00a0': '&nbsp;', '«': '&laquo;', '»': '&raquo;', '§': '&sect;', '¶': '&para;' };

function encode(s, all) {
  let out = '';
  for (const ch of s) {
    if (BASIC[ch]) out += BASIC[ch];
    else if (all && NAMED[ch]) out += NAMED[ch];
    else if (all && ch.codePointAt(0) > 126) out += `&#x${ch.codePointAt(0).toString(16).toUpperCase()};`;
    else out += ch;
  }
  return out;
}

// A <textarea> never runs scripts or loads resources, so using it to decode entities is safe.
function decode(s) {
  const t = document.createElement('textarea');
  t.innerHTML = s;
  return t.value;
}

export default function (root) {
  root.innerHTML = `
    <div class="toolbar">
      <button class="btn primary" data-a="enc">Encode ↓</button>
      <button class="btn primary" data-a="dec">Decode ↑</button>
      <label><input type="checkbox" id="all"> Also encode non-ASCII (é → &amp;#xE9;)</label>
    </div>
    <div class="pane"><div class="pane-h">Text <span class="spacer"></span><button class="btn sm" data-copy="#p">Copy</button></div>
      <textarea id="p" class="code" spellcheck="false">&lt;a href="/?a=1&b=2"&gt;Café © 2026&lt;/a&gt;</textarea></div>
    <div class="pane" style="margin-top:.75rem"><div class="pane-h">Escaped HTML <span class="spacer"></span><button class="btn sm" data-copy="#h">Copy</button></div>
      <textarea id="h" class="code" spellcheck="false"></textarea></div>`;
  const p = $('#p', root), h = $('#h', root);
  p.value = decode(p.value);
  const enc = () => (h.value = encode(p.value, $('#all', root).checked));
  p.addEventListener('input', enc);
  $('#all', root).addEventListener('change', enc);
  root.addEventListener('click', (e) => {
    const c = e.target.closest('[data-copy]');
    if (c) return copyText($(c.dataset.copy, root).value);
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'enc') enc();
    if (a === 'dec') p.value = decode(h.value);
  });
  enc();
}
