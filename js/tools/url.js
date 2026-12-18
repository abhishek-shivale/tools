import { $, copyText, escapeHtml } from '../ui.js';

export default function (root) {
  root.innerHTML = `
    <div class="toolbar">
      <button class="btn primary" data-a="enc">Encode ↓</button>
      <button class="btn primary" data-a="dec">Decode ↑</button>
      <label>Mode
        <select id="mode">
          <option value="component">Component (encodeURIComponent)</option>
          <option value="uri">Full URL (encodeURI)</option>
          <option value="form">Form (spaces as +)</option>
        </select>
      </label>
    </div>
    <div id="err"></div>
    <div class="pane"><div class="pane-h">Decoded <span class="spacer"></span><button class="btn sm" data-copy="#d">Copy</button></div>
      <textarea id="d" class="code" spellcheck="false" style="min-height:110px">https://example.com/search?q=hello world&lang=en#top</textarea></div>
    <div class="pane" style="margin-top:.75rem"><div class="pane-h">Encoded <span class="spacer"></span><button class="btn sm" data-copy="#e">Copy</button></div>
      <textarea id="e" class="code" spellcheck="false" style="min-height:110px"></textarea></div>
    <h3 style="margin-top:1.5rem">URL parser</h3>
    <div class="row"><input id="u" class="code" style="flex:1" spellcheck="false" placeholder="https://user:pass@host:8080/path?x=1#hash"></div>
    <div id="parts"></div>`;

  const d = $('#d', root), e = $('#e', root), err = $('#err', root), mode = () => $('#mode', root).value;
  const fail = (m) => (err.innerHTML = m ? `<div class="error" style="margin-bottom:.75rem">${escapeHtml(m)}</div>` : '');

  function enc() {
    fail();
    const v = d.value;
    e.value = mode() === 'uri' ? encodeURI(v) : mode() === 'form' ? encodeURIComponent(v).replace(/%20/g, '+') : encodeURIComponent(v);
  }
  function dec() {
    fail();
    try {
      const v = mode() === 'form' ? e.value.replace(/\+/g, ' ') : e.value;
      d.value = mode() === 'uri' ? decodeURI(v) : decodeURIComponent(v);
      $('#u', root).value = d.value; parse();
    } catch (x) { fail('Could not decode: ' + x.message + ' (a % sign may not be followed by two hex digits)'); }
  }

  function parse() {
    const box = $('#parts', root);
    const raw = $('#u', root).value.trim();
    if (!raw) { box.innerHTML = ''; return; }
    let u;
    try { u = new URL(raw); } catch { box.innerHTML = '<p class="muted">Not a full URL (needs a scheme like https://).</p>'; return; }
    const rows = [['Protocol', u.protocol], ['Username', u.username], ['Password', u.password], ['Host', u.hostname], ['Port', u.port], ['Path', decodeURIComponent(u.pathname)], ['Query', u.search], ['Hash', u.hash], ['Origin', u.origin]]
      .filter(([, v]) => v);
    const params = [...u.searchParams];
    box.innerHTML = `<div class="kv">${rows.map(([k, v]) => `<span class="k">${k}</span><span class="v">${escapeHtml(v)}</span><button class="btn sm" data-val="${escapeHtml(v)}">Copy</button>`).join('')}</div>
      ${params.length ? `<h3 style="margin-top:1rem">Query parameters (${params.length})</h3><table class="data"><tr><th>Key</th><th>Value (decoded)</th></tr>${params.map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`).join('')}</table>` : ''}`;
  }

  root.addEventListener('click', (ev) => {
    const c = ev.target.closest('[data-copy]');
    if (c) return copyText($(c.dataset.copy, root).value);
    const val = ev.target.closest('[data-val]');
    if (val) return copyText(val.dataset.val);
    const a = ev.target.closest('[data-a]')?.dataset.a;
    if (a === 'enc') enc();
    if (a === 'dec') dec();
  });
  d.addEventListener('input', () => { enc(); $('#u', root).value = d.value; parse(); });
  $('#mode', root).addEventListener('change', enc);
  $('#u', root).addEventListener('input', parse);
  $('#u', root).value = d.value;
  enc(); parse();
}
