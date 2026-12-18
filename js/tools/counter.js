import { $, escapeHtml, formatBytes } from '../ui.js';

const STOP = new Set('the a an and or but of to in on at for with is are was were be been it this that as by from not no yes you i we they he she his her its our your their my me us them so if then than there here have has had do does did will would can could should just also into over about out up more most some any all'.split(' '));

const fmtTime = (min) => (min < 1 ? `${Math.max(1, Math.round(min * 60))} sec` : `${Math.floor(min)} min ${Math.round((min % 1) * 60)} sec`);

export default function (root) {
  root.innerHTML = `
    <textarea id="t" class="tall" placeholder="Type or paste your text…"></textarea>
    <div id="stats" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:.75rem;margin-top:1rem"></div>
    <h3 style="margin-top:1.25rem">Top words</h3>
    <div id="top" class="muted"></div>`;
  const t = $('#t', root);
  t.value = localStorage.getItem('toolbox.counter') || '';

  function run() {
    const s = t.value;
    localStorage.setItem('toolbox.counter', s);
    const words = s.match(/[\p{L}\p{N}'’-]+/gu) || [];
    const stats = [
      ['Words', words.length],
      ['Characters', [...s].length],
      ['No spaces', [...s.replace(/\s/g, '')].length],
      ['Sentences', (s.match(/[^.!?]*[\p{L}\p{N}][^.!?]*([.!?]+|$)/gu) || []).filter((x) => x.trim()).length],
      ['Paragraphs', s.split(/\n\s*\n/).filter((p) => p.trim()).length],
      ['Lines', s ? s.split(/\r?\n/).length : 0],
      ['Reading time', words.length ? fmtTime(words.length / 230) : '—'],
      ['Speaking time', words.length ? fmtTime(words.length / 140) : '—'],
      ['Size (UTF-8)', formatBytes(new TextEncoder().encode(s).length)],
    ];
    $('#stats', root).innerHTML = stats.map(([k, v]) => `<div class="panel" style="padding:.75rem"><div class="label">${k}</div><div style="font-size:1.4rem;font-weight:700">${v}</div></div>`).join('');
    const freq = {};
    for (const w of words) { const k = w.toLowerCase(); if (k.length > 2 && !STOP.has(k)) freq[k] = (freq[k] || 0) + 1; }
    const top = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 15);
    $('#top', root).innerHTML = top.length ? top.map(([w, n]) => `<span class="btn sm" style="margin:0 .3rem .3rem 0;cursor:default">${escapeHtml(w)} <strong>${n}</strong></span>`).join('') : 'Nothing yet.';
  }
  t.addEventListener('input', run);
  run();
  t.focus();
}
