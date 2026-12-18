import { $, copyText, escapeHtml } from '../ui.js';

// Split "helloWorld_foo-bar BAZ" into ["hello", "World", "foo", "bar", "BAZ"].
const words = (s) => s
  .replace(/([a-z\d])([A-Z])/g, '$1 $2')
  .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
  .split(/[^\p{L}\p{N}]+/u)
  .filter(Boolean);
const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
const SMALL = /^(a|an|and|as|at|but|by|for|in|nor|of|on|or|so|the|to|up|yet)$/i;

const CASES = [
  ['lowercase', (s) => s.toLowerCase()],
  ['UPPERCASE', (s) => s.toUpperCase()],
  ['Title Case', (s) => s.toLowerCase().replace(/\S+/g, (w, i) => (i > 0 && SMALL.test(w) ? w : cap(w)))],
  ['Sentence case', (s) => s.toLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (m, a, b) => a + b.toUpperCase())],
  ['camelCase', (s) => words(s).map((w, i) => (i ? cap(w) : w.toLowerCase())).join('')],
  ['PascalCase', (s) => words(s).map(cap).join('')],
  ['snake_case', (s) => words(s).map((w) => w.toLowerCase()).join('_')],
  ['CONSTANT_CASE', (s) => words(s).map((w) => w.toUpperCase()).join('_')],
  ['kebab-case', (s) => words(s).map((w) => w.toLowerCase()).join('-')],
  ['Train-Case', (s) => words(s).map(cap).join('-')],
  ['dot.case', (s) => words(s).map((w) => w.toLowerCase()).join('.')],
  ['path/case', (s) => words(s).map((w) => w.toLowerCase()).join('/')],
  ['aLtErNaTiNg', (s) => [...s].map((c, i) => (i % 2 ? c.toUpperCase() : c.toLowerCase())).join('')],
  ['iNVERSE', (s) => [...s].map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join('')],
];

export default function (root) {
  root.innerHTML = `
    <textarea id="in" spellcheck="false" style="min-height:110px">the quick brown fox jumps over the lazy dog</textarea>
    <div class="kv" id="out" style="margin-top:1rem"></div>`;
  const run = () => {
    const s = $('#in', root).value;
    $('#out', root).innerHTML = CASES.map(([name, f], i) => `<span class="k">${name}</span><span class="v">${escapeHtml(f(s))}</span><button class="btn sm" data-i="${i}">Copy</button>`).join('');
  };
  $('#in', root).addEventListener('input', run);
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) copyText(CASES[+b.dataset.i][1]($('#in', root).value)); });
  run();
}
