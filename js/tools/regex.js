import { $, escapeHtml, copyText, debounce } from '../ui.js';

const CHEATS = [
  ['\\d', 'digit'], ['\\w', 'word char'], ['\\s', 'whitespace'], ['.', 'any char'], ['^ $', 'start / end'],
  ['*', '0 or more'], ['+', '1 or more'], ['?', 'optional'], ['{2,5}', '2 to 5'], ['[abc]', 'any of'],
  ['[^abc]', 'none of'], ['(…)', 'group'], ['(?<name>…)', 'named group'], ['a|b', 'a or b'], ['\\b', 'word boundary'],
];

export default function (root) {
  root.innerHTML = `
    <div class="row" style="align-items:stretch">
      <div style="flex:1;display:flex;align-items:center;gap:.35rem;font-family:var(--mono)">
        <span class="muted">/</span><input id="pat" class="code" style="flex:1" spellcheck="false" value="\\b(\\w+)@(\\w+)\\.com\\b"><span class="muted">/</span>
        <input id="flags" class="code" style="width:5.5em" value="gi" spellcheck="false" aria-label="Flags">
      </div>
    </div>
    <div class="row muted" style="font-size:.85rem">Flags:
      ${['g global', 'i ignore case', 'm multiline', 's dot matches newline', 'u unicode'].map((f) => `<label><input type="checkbox" data-flag="${f[0]}"> ${f}</label>`).join('')}
    </div>
    <div id="err"></div>
    <div class="grid2">
      <div class="pane">
        <div class="pane-h">Test text</div>
        <textarea id="txt" class="code" style="min-height:220px" spellcheck="false">Contact ada@example.com or grace@navy.com.
Not an email: alan@turing.org</textarea>
      </div>
      <div class="pane">
        <div class="pane-h">Matches <span id="count" class="status ok"></span></div>
        <div id="hl" class="panel code" style="white-space:pre-wrap;word-break:break-word;min-height:220px;margin:0"></div>
      </div>
    </div>
    <div class="grid2" style="margin-top:1rem">
      <div class="pane">
        <div class="pane-h">Replace with <span class="muted" style="font-weight:400">($1, $&lt;name&gt;, $&amp;)</span></div>
        <input id="rep" class="code" value="[$1 at $2]" spellcheck="false">
        <div class="pane-h" style="margin-top:.6rem">Result <span class="spacer"></span><button class="btn sm" data-copy>Copy</button></div>
        <textarea id="res" class="code" readonly style="min-height:110px"></textarea>
      </div>
      <div class="pane">
        <div class="pane-h">Match details</div>
        <div class="table-wrap" id="groups" style="max-height:240px"></div>
      </div>
    </div>
    <details style="margin-top:1rem"><summary class="muted">Cheat sheet</summary>
      <div class="kv" style="grid-template-columns:max-content 1fr;margin-top:.5rem">${CHEATS.map(([k, v]) => `<code>${escapeHtml(k)}</code><span class="muted">${v}</span>`).join('')}</div>
    </details>`;

  const pat = $('#pat', root), flags = $('#flags', root), txt = $('#txt', root), hl = $('#hl', root), err = $('#err', root);
  const syncBoxes = () => root.querySelectorAll('[data-flag]').forEach((c) => (c.checked = flags.value.includes(c.dataset.flag)));

  function run() {
    err.innerHTML = '';
    let re;
    try { re = new RegExp(pat.value, flags.value); }
    catch (e) { err.innerHTML = `<div class="error" style="margin-bottom:.75rem">${escapeHtml(e.message)}</div>`; hl.textContent = txt.value; $('#count', root).textContent = ''; return; }
    const text = txt.value;
    const matches = [];
    if (pat.value === '') { /* empty pattern matches everywhere; show nothing */ }
    else if (re.global || re.sticky) {
      re.lastIndex = 0;
      let m, guard = 0;
      while ((m = re.exec(text)) && guard++ < 10000) {
        matches.push(m);
        if (m[0] === '') re.lastIndex++; // avoid infinite loop on zero-length matches
      }
    } else { const m = re.exec(text); if (m) matches.push(m); }

    let html = '', last = 0;
    for (const m of matches) {
      html += escapeHtml(text.slice(last, m.index)) + `<mark>${escapeHtml(m[0]) || '<span class="muted">∅</span>'}</mark>`;
      last = m.index + m[0].length;
    }
    hl.innerHTML = html + escapeHtml(text.slice(last));
    $('#count', root).textContent = matches.length ? `${matches.length} match${matches.length > 1 ? 'es' : ''}` : 'No matches';
    $('#count', root).className = 'status ' + (matches.length ? 'ok' : 'err');

    const maxG = Math.max(0, ...matches.map((m) => m.length - 1));
    $('#groups', root).innerHTML = matches.length ? `<table class="data"><tr><th>#</th><th>Index</th><th>Match</th>${Array.from({ length: maxG }, (_, i) => `<th>$${i + 1}</th>`).join('')}</tr>${matches.slice(0, 500)
      .map((m, i) => `<tr><td>${i + 1}</td><td>${m.index}</td><td>${escapeHtml(m[0])}</td>${Array.from({ length: maxG }, (_, g) => `<td>${escapeHtml(m[g + 1] ?? '')}</td>`).join('')}</tr>`).join('')}</table>` : '<p class="muted">No matches.</p>';

    try { $('#res', root).value = text.replace(re, $('#rep', root).value); } catch {}
  }

  const live = debounce(run, 120);
  [pat, txt, $('#rep', root)].forEach((el) => el.addEventListener('input', live));
  flags.addEventListener('input', () => { syncBoxes(); live(); });
  root.querySelectorAll('[data-flag]').forEach((c) => c.addEventListener('change', () => {
    const set = new Set(flags.value);
    c.checked ? set.add(c.dataset.flag) : set.delete(c.dataset.flag);
    flags.value = [...set].join('');
    run();
  }));
  root.querySelector('[data-copy]').addEventListener('click', () => copyText($('#res', root).value));
  syncBoxes();
  run();
}
