import { $, copyText } from '../ui.js';

const W = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum curabitur pretium tincidunt lacus nunc pulvinar sapien ligula viverra mauris vitae ultricies leo integer malesuada facilisis morbi tristique senectus netus fames ac turpis egestas pellentesque habitant'.split(' ');

const r = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const word = () => W[r(0, W.length - 1)];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
function sentence() {
  const n = r(6, 14);
  const words = Array.from({ length: n }, word);
  if (n > 8) words[r(3, n - 3)] += ',';
  return cap(words.join(' ')) + '.';
}
const paragraph = () => Array.from({ length: r(3, 6) }, sentence).join(' ');
const CLASSIC = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.';

export default function (root) {
  root.innerHTML = `
    <div class="toolbar">
      <label>Generate <input type="number" id="n" min="1" max="500" value="3"></label>
      <select id="unit"><option value="p">paragraphs</option><option value="s">sentences</option><option value="w">words</option><option value="l">list items</option></select>
      <label><input type="checkbox" id="classic" checked> Start with “Lorem ipsum…”</label>
      <label><input type="checkbox" id="html"> Wrap in HTML tags</label>
      <button class="btn primary" data-a="gen">Generate</button>
      <span class="spacer"></span><button class="btn" data-a="copy">Copy</button>
    </div>
    <textarea id="out" class="tall" spellcheck="false"></textarea>
    <div id="cnt" class="muted" style="margin-top:.4rem;font-size:.85rem"></div>`;
  const out = $('#out', root);

  function gen() {
    const n = Math.max(1, Math.min(500, +$('#n', root).value || 1));
    const u = $('#unit', root).value, html = $('#html', root).checked, classic = $('#classic', root).checked;
    let items;
    if (u === 'w') { items = [Array.from({ length: n }, word).join(' ')]; if (classic) items[0] = 'lorem ipsum ' + items[0].split(' ').slice(2).join(' '); items[0] = cap(items[0].trim()); }
    else if (u === 's' || u === 'l') items = Array.from({ length: n }, sentence);
    else items = Array.from({ length: n }, paragraph);
    if (classic && u !== 'w') items[0] = u === 'p' ? CLASSIC + ' ' + items[0] : CLASSIC;
    if (html) out.value = u === 'l' ? `<ul>\n${items.map((i) => `  <li>${i}</li>`).join('\n')}\n</ul>` : u === 'p' ? items.map((p) => `<p>${p}</p>`).join('\n\n') : `<p>${items.join(' ')}</p>`;
    else out.value = u === 'p' ? items.join('\n\n') : u === 'l' ? items.map((i) => '• ' + i).join('\n') : items.join(' ');
    $('#cnt', root).textContent = `${out.value.split(/\s+/).filter(Boolean).length} words · ${out.value.length} characters`;
  }
  root.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'gen') gen();
    if (a === 'copy') copyText(out.value);
  });
  root.querySelectorAll('input,select').forEach((el) => el.addEventListener('change', gen));
  gen();
}
