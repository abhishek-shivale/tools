import { $, copyText, escapeHtml } from '../ui.js';

const SETS = {
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lower: 'abcdefghijklmnopqrstuvwxyz',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.<>/?~',
};
const AMBIGUOUS = /[O0oIl1|`'"]/g;
const WORDS = ('able acid aged also area army away baby back ball band bank base bath bear beat bell belt best bird blow blue boat body bone book boot born boss both bowl bulk burn bush busy cake call calm came camp card care cart case cash cast cell chat chip city clay club coal coat code cold come cook cool cope copy core corn cost crew crop dark data date dawn days deal dear deep deny desk dial diet disk dock door dose down draw drop drum duck dust duty each earn ease east easy edge else even ever exit face fact fair fall farm fast fear feed feel file fill film find fine fire firm fish five flag flat flow folk food foot ford form fort four free frog fuel full fund gain game gate gear gift girl give glad goal gold golf good grab gray grew grid grow gulf hair half hall hand hang hard harm hat head hear heat held help herb hero hide high hill hint hold hole holy home hope horn host hour huge hunt idea inch into iron item jazz join joke jump jury just keen keep kept kick kind king kite knee knew know lack lady lake lamp land lane last late lawn lead leaf lean left lens life lift like lime line link lion list live load loan lock logo long look loop lord lose loud love luck lung made mail main make male mall many maps mark mass meal meat meet melt menu mild milk mill mind mine mint miss mode moon more most move much must nail name navy near neat neck need nest news next nice nine node none noon norm nose note oath odds okay once only open oven over pace pack page pain pair palm park part pass past path peak pick pier pile pine pink pipe plan play plot plug plus poem poet pole pond pool port pose post pour pull pump pure push quiz race rack rain rank rare rate read real rely rent rest rice rich ride ring rise risk road rock role roof room root rope rose ruby rule rush safe sage sail salt same sand save seal seat seed seek self sell send ship shoe shop shot show sick side sign silk sing site size skin slip slow snow soap sock soft soil sold sole some song soon sort soul soup spin spot star stay step stir stop such suit sure swim tail take tale talk tall tank tape task team tell tend tent term test text than that then they thin tide tile time tiny tone tool town tree trip true tube tune turn twin type unit upon used user vast verb very view vote wage wait wake walk wall want warm wash wave weak wear week well west what when whip wide wife wild will wind wine wing wire wise wish wood wool word work yard year yoga zero zone').split(' ');

// Uniform random integer in [0, n) without modulo bias.
function rand(n) {
  const max = Math.floor(0x100000000 / n) * n;
  const a = new Uint32Array(1);
  do crypto.getRandomValues(a); while (a[0] >= max);
  return a[0] % n;
}
const pick = (s) => s[rand(s.length)];
function shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = rand(i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }

function strength(bits) {
  if (bits < 40) return ['Weak', 'var(--err)', 20];
  if (bits < 60) return ['Fair', 'var(--warn)', 45];
  if (bits < 80) return ['Good', 'var(--ok)', 70];
  return ['Very strong', 'var(--ok)', 100];
}

export default function (root) {
  root.innerHTML = `
    <div class="toolbar"><span class="seg" id="mode"><button class="on" data-m="pw">Password</button><button data-m="pp">Passphrase</button></span></div>
    <div class="panel">
      <div id="opts-pw">
        <div class="row"><label>Length <input type="range" id="len" min="4" max="128" value="20" style="width:220px"> <strong id="lenv">20</strong></label></div>
        <div class="row">
          <label><input type="checkbox" id="upper" checked> A–Z</label>
          <label><input type="checkbox" id="lower" checked> a–z</label>
          <label><input type="checkbox" id="digits" checked> 0–9</label>
          <label><input type="checkbox" id="symbols" checked> !@#$</label>
          <label><input type="checkbox" id="amb"> Avoid look-alikes (0/O, 1/l)</label>
        </div>
      </div>
      <div id="opts-pp" hidden>
        <div class="row">
          <label>Words <input type="number" id="words" min="3" max="12" value="5"></label>
          <label>Separator <input type="text" id="sep" value="-" style="width:3em"></label>
          <label><input type="checkbox" id="cap" checked> Capitalize</label>
          <label><input type="checkbox" id="num" checked> Add a number</label>
        </div>
      </div>
      <div class="row"><label>How many <input type="number" id="count" min="1" max="100" value="5"></label>
        <button class="btn primary" data-a="gen">Generate</button></div>
    </div>
    <div id="list" style="margin-top:1rem"></div>`;

  let mode = 'pw';
  const list = $('#list', root);

  function genPw() {
    const len = +$('#len', root).value;
    let sets = Object.keys(SETS).filter((k) => $('#' + k, root).checked).map((k) => SETS[k]);
    if ($('#amb', root).checked) sets = sets.map((s) => s.replace(AMBIGUOUS, ''));
    if (!sets.length) return { pw: '', bits: 0 };
    const all = sets.join('');
    // Guarantee one character from each chosen set, then fill and shuffle.
    const chars = sets.slice(0, len).map(pick);
    while (chars.length < len) chars.push(pick(all));
    return { pw: shuffle(chars).join(''), bits: len * Math.log2(all.length) };
  }
  function genPp() {
    const n = Math.max(3, Math.min(12, +$('#words', root).value || 5));
    const words = Array.from({ length: n }, () => { const w = pick(WORDS); return $('#cap', root).checked ? w[0].toUpperCase() + w.slice(1) : w; });
    let bits = n * Math.log2(WORDS.length);
    if ($('#num', root).checked) { const i = rand(n); words[i] += rand(10); bits += Math.log2(10 * n); }
    return { pw: words.join($('#sep', root).value), bits };
  }

  function gen() {
    $('#lenv', root).textContent = $('#len', root).value;
    const n = Math.max(1, Math.min(100, +$('#count', root).value || 1));
    const items = Array.from({ length: n }, mode === 'pw' ? genPw : genPp);
    if (!items[0].pw) { list.innerHTML = '<p class="muted">Pick at least one character type.</p>'; return; }
    const [label, color, pct] = strength(items[0].bits);
    list.innerHTML = `<div class="row"><span>Strength: <strong style="color:${color}">${label}</strong> · ~${Math.round(items[0].bits)} bits of entropy</span>
      <span style="flex:1;max-width:240px;height:8px;background:var(--panel-2);border-radius:4px;overflow:hidden"><span style="display:block;height:100%;width:${pct}%;background:${color}"></span></span></div>
      <div class="kv" style="grid-template-columns:1fr auto">${items.map((it, i) => `<span class="v" style="font-size:15px">${escapeHtml(it.pw)}</span><button class="btn sm" data-i="${i}">Copy</button>`).join('')}</div>
      <div class="row" style="margin-top:.75rem"><button class="btn" data-a="all">Copy all</button></div>`;
    list._items = items;
  }

  root.addEventListener('click', (e) => {
    const m = e.target.closest('[data-m]');
    if (m) {
      mode = m.dataset.m;
      root.querySelectorAll('#mode button').forEach((b) => b.classList.toggle('on', b === m));
      $('#opts-pw', root).hidden = mode !== 'pw'; $('#opts-pp', root).hidden = mode !== 'pp';
      gen();
    }
    const i = e.target.closest('[data-i]');
    if (i) copyText(list._items[+i.dataset.i].pw);
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'gen') gen();
    if (a === 'all') copyText(list._items.map((x) => x.pw).join('\n'));
  });
  root.querySelectorAll('input').forEach((el) => el.addEventListener('input', gen));
  gen();
}
