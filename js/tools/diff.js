import { $, escapeHtml } from '../ui.js';

// Myers O(ND) diff over arrays of strings. Returns [['=', line] | ['-', line] | ['+', line]].
function myers(a, b, eq = (x, y) => x === y) {
  const n = a.length, m = b.length, max = n + m;
  if (max === 0) return [];
  const off = max + 1;
  const v = new Int32Array(2 * max + 3);
  const trace = [];
  let found = -1;
  outer: for (let d = 0; d <= max; d++) {
    trace.push(v.slice(off - d - 1, off + d + 2)); // only the part of v that step d can read
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && eq(a[x], b[y])) { x++; y++; }
      v[off + k] = x;
      if (x >= n && y >= m) { found = d; break outer; }
    }
  }
  const ops = [];
  let x = n, y = m;
  for (let d = found; d >= 0; d--) {
    const snap = trace[d], get = (k) => snap[k + d + 1];
    const k = x - y;
    const prevK = k === -d || (k !== d && get(k - 1) < get(k + 1)) ? k + 1 : k - 1;
    const prevX = d === 0 ? 0 : get(prevK), prevY = d === 0 ? 0 : prevX - prevK;
    while (x > prevX && y > prevY) { ops.push(['=', a[x - 1], x, y]); x--; y--; }
    if (d > 0) {
      if (x === prevX) ops.push(['+', b[y - 1], 0, y]);
      else ops.push(['-', a[x - 1], x, 0]);
    }
    x = prevX; y = prevY;
  }
  return ops.reverse();
}

export default function (root) {
  root.innerHTML = `
    <div class="grid2">
      <div class="pane"><div class="pane-h">Original</div><textarea id="a" class="code" style="min-height:220px" spellcheck="false"></textarea></div>
      <div class="pane"><div class="pane-h">Changed</div><textarea id="b" class="code" style="min-height:220px" spellcheck="false"></textarea></div>
    </div>
    <div class="toolbar" style="margin-top:.75rem">
      <button class="btn primary" data-a="diff">Compare</button>
      <label><input type="checkbox" id="ws"> Ignore whitespace</label>
      <label><input type="checkbox" id="ic"> Ignore case</label>
      <label><input type="checkbox" id="only"> Only show changes</label>
      <button class="btn" data-a="swap">Swap</button>
      <span class="spacer"></span><span id="sum" class="muted"></span>
    </div>
    <div id="out" class="panel code" style="padding:0;overflow:auto"></div>`;
  const a = $('#a', root), b = $('#b', root), out = $('#out', root), sum = $('#sum', root);

  function run() {
    const A = a.value.split(/\r?\n/), B = b.value.split(/\r?\n/);
    if (A.length + B.length > 40000) { out.innerHTML = '<div class="error">Texts are too large to compare here (over 40,000 lines combined).</div>'; return; }
    const norm = (s) => { if ($('#ws', root).checked) s = s.replace(/\s+/g, ' ').trim(); if ($('#ic', root).checked) s = s.toLowerCase(); return s; };
    const ops = myers(A, B, (x, y) => norm(x) === norm(y));
    const add = ops.filter((o) => o[0] === '+').length, del = ops.filter((o) => o[0] === '-').length;
    sum.textContent = add || del ? `+${add} added · −${del} removed` : 'No differences ✓';
    const only = $('#only', root).checked;
    const rows = ops.map(([t, line, ln, rn], i) => {
      if (only && t === '=' && !ops.slice(Math.max(0, i - 2), i + 3).some((o) => o[0] !== '=')) return '';
      const bg = t === '+' ? 'var(--add)' : t === '-' ? 'var(--del)' : 'transparent';
      return `<tr style="background:${bg}"><td class="muted ln">${ln || ''}</td><td class="muted ln">${rn || ''}</td><td class="ln" style="color:${t === '+' ? 'var(--ok)' : t === '-' ? 'var(--err)' : 'var(--muted)'}">${t === '=' ? '' : t}</td><td style="white-space:pre-wrap;word-break:break-all;width:100%">${escapeHtml(line) || ' '}</td></tr>`;
    });
    out.innerHTML = `<style>#out td{padding:1px 8px;vertical-align:top}#out .ln{text-align:right;user-select:none;white-space:nowrap}</style><table style="border-collapse:collapse;width:100%;font-size:13px">${rows.join('')}</table>`;
  }

  root.addEventListener('click', (e) => {
    const act = e.target.closest('[data-a]')?.dataset.a;
    if (act === 'diff') run();
    if (act === 'swap') { [a.value, b.value] = [b.value, a.value]; run(); }
  });
  root.querySelectorAll('input[type=checkbox]').forEach((c) => c.addEventListener('change', run));
  a.value = 'apple\nbanana\ncherry\ndate\nelderberry';
  b.value = 'apple\nblueberry\ncherry\ndate\nfig\nelderberry';
  run();
}
