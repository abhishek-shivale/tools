import { $, copyText, download, toast } from '../ui.js';

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

export default function (root) {
  root.innerHTML = `
    <div class="toolbar">
      <button class="btn" data-op="az">Sort A→Z</button>
      <button class="btn" data-op="za">Sort Z→A</button>
      <button class="btn" data-op="len">Sort by length</button>
      <button class="btn" data-op="rev">Reverse</button>
      <button class="btn" data-op="shuf">Shuffle</button>
      <button class="btn" data-op="uniq">Remove duplicates</button>
      <button class="btn" data-op="empty">Remove empty</button>
      <button class="btn" data-op="trim">Trim spaces</button>
      <button class="btn" data-op="num">Number lines</button>
    </div>
    <div class="toolbar">
      <label>Prefix <input id="pre" type="text" style="width:7em"></label>
      <label>Suffix <input id="suf" type="text" style="width:7em"></label>
      <button class="btn" data-op="wrap">Add</button>
      <label style="margin-left:.75rem">Separator <input id="sep" type="text" value=", " style="width:5em"></label>
      <button class="btn" data-op="join">Join lines</button>
      <button class="btn" data-op="split">Split into lines</button>
      <label style="margin-left:.75rem">Find <input id="find" type="text" style="width:8em"></label>
      <button class="btn" data-op="keep">Keep matching</button>
      <button class="btn" data-op="drop">Remove matching</button>
    </div>
    <div class="pane">
      <div class="pane-h"><span id="info"></span><span class="spacer"></span>
        <button class="btn sm" data-a="undo">Undo</button>
        <button class="btn sm" data-a="copy">Copy</button>
        <button class="btn sm" data-a="dl">Download</button>
      </div>
      <textarea id="t" class="code tall" spellcheck="false">banana
apple
cherry
apple

  date
banana
item10
item2</textarea>
    </div>`;
  const t = $('#t', root), history = [];
  const info = () => { const l = t.value ? t.value.split('\n') : []; $('#info', root).textContent = `${l.length} lines · ${new Set(l).size} unique`; };
  const v = (id) => $('#' + id, root).value;

  const OPS = {
    az: (l) => [...l].sort(collator.compare),
    za: (l) => [...l].sort(collator.compare).reverse(),
    len: (l) => [...l].sort((a, b) => a.length - b.length || collator.compare(a, b)),
    rev: (l) => [...l].reverse(),
    shuf: (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
    uniq: (l) => [...new Set(l)],
    empty: (l) => l.filter((x) => x.trim()),
    trim: (l) => l.map((x) => x.trim()),
    num: (l) => l.map((x, i) => `${i + 1}. ${x}`),
    wrap: (l) => l.map((x) => v('pre') + x + v('suf')),
    join: (l) => [l.join(v('sep').replace(/\\n/g, '\n').replace(/\\t/g, '\t'))],
    split: (l) => (v('sep') ? l.join('\n').split(v('sep').replace(/\\n/g, '\n').replace(/\\t/g, '\t')) : l),
    keep: (l) => l.filter((x) => x.includes(v('find'))),
    drop: (l) => l.filter((x) => !v('find') || !x.includes(v('find'))),
  };

  root.addEventListener('click', (e) => {
    const op = e.target.closest('[data-op]')?.dataset.op;
    if (op) {
      history.push(t.value);
      const before = t.value.split('\n').length;
      t.value = OPS[op](t.value.split('\n')).join('\n');
      info();
      const after = t.value.split('\n').length;
      if (after !== before) toast(`${before} → ${after} lines`);
    }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'undo') { if (history.length) { t.value = history.pop(); info(); } else toast('Nothing to undo', 'warn'); }
    if (a === 'copy') copyText(t.value);
    if (a === 'dl') download(t.value, 'lines.txt');
  });
  t.addEventListener('input', info);
  info();
}
