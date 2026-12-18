import { $, copyText, download, escapeHtml, readFile } from '../ui.js';

// RFC 4180-style parser: handles quoted fields, escaped quotes and newlines inside quotes.
function parseCSV(text, delim) {
  const rows = [];
  let row = [], field = '', i = 0, q = false;
  while (i < text.length) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"' && field === '') q = true;
    else if (c === delim) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
    i++;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => !(r.length === 1 && r[0] === ''));
}

function detectDelim(text) {
  const line = text.split(/\r?\n/)[0] || '';
  return [',', '\t', ';', '|'].map((d) => [d, line.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
}

function typed(v) {
  if (v === '') return '';
  if (/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(v)) return Number(v);
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (v === 'null') return null;
  return v;
}

function cell(v, delim) {
  if (v == null) return '';
  const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
  return /["\r\n]/.test(s) || s.includes(delim) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

export default function (root) {
  root.innerHTML = `
    <div class="toolbar">
      <button class="btn primary" data-a="c2j">CSV → JSON</button>
      <button class="btn primary" data-a="j2c">JSON → CSV</button>
      <label>Delimiter
        <select id="delim"><option value="auto">Auto</option><option value=",">Comma ,</option><option value="\t">Tab</option><option value=";">Semicolon ;</option><option value="|">Pipe |</option></select>
      </label>
      <label><input type="checkbox" id="header" checked> First row is header</label>
      <label><input type="checkbox" id="types" checked> Detect numbers/booleans</label>
      <span class="spacer"></span>
      <button class="btn" data-a="open">Open file</button>
      <button class="btn" data-a="sample">Sample</button>
      <input type="file" id="file" accept=".csv,.tsv,.txt,.json" hidden>
    </div>
    <div id="err"></div>
    <div class="grid2">
      <div class="pane">
        <div class="pane-h">CSV <span class="spacer"></span><button class="btn sm" data-copy="#c">Copy</button><button class="btn sm" data-a="dc">Download</button></div>
        <textarea id="c" class="code tall" spellcheck="false" placeholder="name,age&#10;Ada,36"></textarea>
      </div>
      <div class="pane">
        <div class="pane-h">JSON <span class="spacer"></span><button class="btn sm" data-copy="#j">Copy</button><button class="btn sm" data-a="dj">Download</button></div>
        <textarea id="j" class="code tall" spellcheck="false" placeholder='[{"name":"Ada","age":36}]'></textarea>
      </div>
    </div>
    <h3 style="margin-top:1.25rem">Table preview</h3>
    <div class="table-wrap" id="preview"><p class="muted">Convert something to see it as a table.</p></div>`;

  const c = $('#c', root), j = $('#j', root), err = $('#err', root), preview = $('#preview', root);
  const delim = () => { const d = $('#delim', root).value; return d === 'auto' ? detectDelim(c.value) : d; };

  function showTable(rows, header) {
    if (!rows.length) { preview.innerHTML = '<p class="muted">No rows.</p>'; return; }
    const shown = rows.slice(0, 200);
    preview.innerHTML = `<table class="data"><thead><tr>${header.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${shown
      .map((r) => `<tr>${header.map((_, i) => `<td>${escapeHtml(r[i] == null ? '' : typeof r[i] === 'object' ? JSON.stringify(r[i]) : r[i])}</td>`).join('')}</tr>`)
      .join('')}</tbody></table>${rows.length > 200 ? `<p class="muted">Showing 200 of ${rows.length} rows.</p>` : ''}`;
  }

  function c2j() {
    err.innerHTML = '';
    const rows = parseCSV(c.value, delim());
    const conv = $('#types', root).checked ? typed : (v) => v;
    if (!rows.length) { j.value = '[]'; return showTable([], []); }
    if ($('#header', root).checked) {
      const head = rows[0].map((h, i) => h.trim() || `column${i + 1}`);
      const data = rows.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, conv(r[i] ?? '')])));
      j.value = JSON.stringify(data, null, 2);
      showTable(rows.slice(1), head);
    } else {
      j.value = JSON.stringify(rows.map((r) => r.map(conv)), null, 2);
      showTable(rows, rows[0].map((_, i) => `#${i + 1}`));
    }
  }

  function j2c() {
    err.innerHTML = '';
    let data;
    try { data = JSON.parse(j.value); } catch (e) { err.innerHTML = `<div class="error" style="margin-bottom:.75rem">${escapeHtml(e.message)}</div>`; return; }
    if (!Array.isArray(data)) data = [data];
    const d = $('#delim', root).value === 'auto' ? ',' : $('#delim', root).value;
    let head, rows;
    if (data.every(Array.isArray)) { head = null; rows = data; }
    else {
      head = [...new Set(data.flatMap((o) => (o && typeof o === 'object' ? Object.keys(o) : ['value'])))];
      rows = data.map((o) => head.map((h) => (o && typeof o === 'object' ? o[h] : h === 'value' ? o : '')));
    }
    c.value = (head ? [head, ...rows] : rows).map((r) => r.map((v) => cell(v, d)).join(d)).join('\n');
    showTable(rows, head || (rows[0] || []).map((_, i) => `#${i + 1}`));
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-copy]');
    if (b) return copyText($(b.dataset.copy, root).value);
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'c2j') c2j();
    if (a === 'j2c') j2c();
    if (a === 'open') $('#file', root).click();
    if (a === 'sample') { c.value = 'id,name,email,active\n1,Ada Lovelace,ada@example.com,true\n2,"Hopper, Grace",grace@example.com,false\n3,Alan Turing,alan@example.com,true'; c2j(); }
    if (a === 'dc') download(c.value, 'data.csv', 'text/csv');
    if (a === 'dj') download(j.value, 'data.json', 'application/json');
  });
  $('#file', root).addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const text = await readFile(f);
    if (/\.json$/i.test(f.name)) { j.value = text; j2c(); } else { c.value = text; c2j(); }
    e.target.value = '';
  });
}
