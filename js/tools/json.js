import { $, copyText, download, debounce, readFile } from '../ui.js';

const SAMPLE = '{"name":"Toolbox","version":1.2,"private":true,"tags":["json","tools"],"author":{"name":"You","url":null},"items":[{"id":1,"ok":true},{"id":2,"ok":false}]}';

function sortKeys(v) {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])]));
  return v;
}

// Browsers word JSON errors differently and newer Chrome omits the position, so when
// JSON.parse fails we scan the text ourselves to find where it breaks.
function errorPos(t) {
  let i = 0;
  const NUM = /-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/y;
  const ws = () => { while (i < t.length && ' \t\n\r'.includes(t[i])) i++; };
  const fail = () => { throw i; };
  function str() {
    i++;
    while (i < t.length) {
      const c = t[i];
      if (c === '"') { i++; return; }
      if (c === '\\') i += 2; else if (c < ' ') fail(); else i++;
    }
    fail();
  }
  function value() {
    ws();
    const c = t[i];
    if (c === '{') {
      i++; ws();
      if (t[i] === '}') { i++; return; }
      for (;;) {
        ws(); if (t[i] !== '"') fail(); str();
        ws(); if (t[i] !== ':') fail(); i++;
        value(); ws();
        if (t[i] === ',') { i++; continue; }
        if (t[i] === '}') { i++; return; }
        fail();
      }
    }
    if (c === '[') {
      i++; ws();
      if (t[i] === ']') { i++; return; }
      for (;;) {
        value(); ws();
        if (t[i] === ',') { i++; continue; }
        if (t[i] === ']') { i++; return; }
        fail();
      }
    }
    if (c === '"') return str();
    NUM.lastIndex = i;
    const m = NUM.exec(t);
    if (m) { i += m[0].length; return; }
    for (const w of ['true', 'false', 'null']) if (t.startsWith(w, i)) { i += w.length; return; }
    fail();
  }
  try { value(); ws(); if (i < t.length) fail(); return -1; }
  catch (p) { return typeof p === 'number' ? p : -1; }
}

function describeError(err, text) {
  const pos = errorPos(text);
  if (pos < 0) return err.message;
  const before = text.slice(0, pos);
  const line = before.split('\n').length, col = pos - before.lastIndexOf('\n');
  const found = pos >= text.length ? 'end of input' : JSON.stringify(text[pos]);
  let hint = '';
  if (text[pos] === "'") hint = ' — JSON needs double quotes';
  else if ((text[pos] === '}' || text[pos] === ']') && /,\s*$/.test(before)) hint = ' — remove the trailing comma';
  else if (/[A-Za-z_$]/.test(text[pos] || '') && /[{,:\[]\s*$/.test(before)) hint = ' — keys and strings must be in double quotes';
  return `Unexpected ${found} at line ${line}, column ${col}${hint}`;
}

function stats(v) {
  let keys = 0, depth = 0;
  (function walk(x, d) {
    depth = Math.max(depth, d);
    if (Array.isArray(x)) x.forEach((y) => walk(y, d + 1));
    else if (x && typeof x === 'object') for (const k in x) { keys++; walk(x[k], d + 1); }
  })(v, 0);
  return `${keys} keys · depth ${depth}`;
}

export default function (root) {
  root.innerHTML = `
    <div class="toolbar">
      <button class="btn primary" data-a="format">Format</button>
      <button class="btn" data-a="minify">Minify</button>
      <label>Indent
        <select id="indent"><option value="2">2 spaces</option><option value="4">4 spaces</option><option value="tab">Tab</option></select>
      </label>
      <label><input type="checkbox" id="sort"> Sort keys</label>
      <span class="spacer"></span>
      <button class="btn" data-a="open">Open file</button>
      <button class="btn" data-a="sample">Sample</button>
      <button class="btn" data-a="clear">Clear</button>
      <input type="file" id="file" accept=".json,application/json,text/plain" hidden>
    </div>
    <div class="grid2">
      <div class="pane">
        <div class="pane-h">Input <span id="status" class="status"></span></div>
        <textarea id="in" class="code tall" spellcheck="false" placeholder="Paste JSON here…"></textarea>
      </div>
      <div class="pane">
        <div class="pane-h">Output <span class="spacer"></span>
          <button class="btn sm" data-a="copy">Copy</button>
          <button class="btn sm" data-a="download">Download</button>
        </div>
        <textarea id="out" class="code tall" spellcheck="false" readonly></textarea>
      </div>
    </div>`;

  const inp = $('#in', root), out = $('#out', root), status = $('#status', root);

  function parse() {
    const text = inp.value;
    if (!text.trim()) { status.textContent = ''; status.className = 'status'; return undefined; }
    try {
      let v = JSON.parse(text);
      status.textContent = '✓ Valid JSON · ' + stats(v);
      status.className = 'status ok';
      if ($('#sort', root).checked) v = sortKeys(v);
      return v;
    } catch (e) {
      status.textContent = '✗ ' + describeError(e, text);
      status.className = 'status err';
      return undefined;
    }
  }

  function run(mode) {
    const v = parse();
    if (v === undefined) { if (inp.value.trim()) out.value = ''; return; }
    const ind = $('#indent', root).value;
    out.value = mode === 'minify' ? JSON.stringify(v) : JSON.stringify(v, null, ind === 'tab' ? '\t' : +ind);
  }

  let lastMode = 'format';
  const live = debounce(() => run(lastMode), 250);
  inp.addEventListener('input', live);
  $('#indent', root).addEventListener('change', () => run(lastMode));
  $('#sort', root).addEventListener('change', () => run(lastMode));
  $('#file', root).addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (f) { inp.value = await readFile(f); run(lastMode); }
  });

  root.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (!a) return;
    if (a === 'format' || a === 'minify') { lastMode = a; run(a); }
    if (a === 'sample') { inp.value = SAMPLE; run(lastMode); }
    if (a === 'clear') { inp.value = out.value = ''; parse(); }
    if (a === 'copy') copyText(out.value);
    if (a === 'download') download(out.value, 'data.json', 'application/json');
    if (a === 'open') $('#file', root).click();
  });
  inp.focus();
}
