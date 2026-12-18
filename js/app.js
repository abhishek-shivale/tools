import { TOOLS, CATEGORIES } from './registry.js';
import { $, escapeHtml, toast } from './ui.js';

const main = $('#main');
const sidebar = $('#sidebar');
const search = $('#search');
let cleanup = null;
let renderToken = 0;

function matches(t, q) {
  if (!q) return true;
  const hay = (t.name + ' ' + t.desc + ' ' + t.keys + ' ' + t.id).toLowerCase();
  return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
}

function renderSidebar(activeId) {
  const q = search.value.trim();
  sidebar.innerHTML = CATEGORIES.map((c) => {
    const items = TOOLS.filter((t) => t.cat === c.id && matches(t, q));
    if (!items.length) return '';
    return `<div class="nav-group"><div class="nav-title">${c.name}</div>${items
      .map((t) => `<a href="#/${t.id}" class="nav-item ${t.id === activeId ? 'active' : ''}"><span class="nav-icon">${escapeHtml(t.icon)}</span>${escapeHtml(t.name)}</a>`)
      .join('')}</div>`;
  }).join('') || '<div class="muted pad">No tools match.</div>';
}

function renderHome() {
  const q = search.value.trim();
  document.title = 'Toolbox';
  main.innerHTML = `
    <section class="hero">
      <h1>Toolbox</h1>
      <p class="muted">${TOOLS.length} tools that run entirely in your browser. Nothing you paste or upload leaves your device.</p>
    </section>
    ${CATEGORIES.map((c) => {
      const items = TOOLS.filter((t) => t.cat === c.id && matches(t, q));
      if (!items.length) return '';
      return `<section class="cat"><h2>${c.name}</h2><div class="cards">${items
        .map((t) => `<a class="card" href="#/${t.id}"><span class="card-icon">${escapeHtml(t.icon)}</span><span><strong>${escapeHtml(t.name)}</strong><span class="muted">${escapeHtml(t.desc)}</span></span></a>`)
        .join('')}</div></section>`;
    }).join('') || '<p class="muted">No tools match your search.</p>'}`;
}

async function route() {
  const id = location.hash.replace(/^#\/?/, '').split('?')[0];
  const token = ++renderToken;
  if (cleanup) { try { cleanup(); } catch {} cleanup = null; }
  document.body.classList.remove('nav-open');
  const tool = TOOLS.find((t) => t.id === id);
  renderSidebar(tool?.id);
  if (!tool) { renderHome(); return; }

  document.title = `${tool.name} · Toolbox`;
  main.innerHTML = `
    <div class="tool-head">
      <h1>${escapeHtml(tool.name)}</h1>
      <p class="muted">${escapeHtml(tool.desc)}</p>
    </div>
    <div class="tool" id="tool"><div class="muted">Loading…</div></div>`;
  try {
    const mod = await import(`./tools/${tool.id}.js`);
    if (token !== renderToken) return; // user navigated away while loading
    const root = $('#tool');
    root.innerHTML = '';
    cleanup = (await mod.default(root)) || null;
  } catch (err) {
    console.error(err);
    $('#tool').innerHTML = `<div class="error">This tool failed to load: ${escapeHtml(err.message)}</div>`;
  }
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

search.addEventListener('input', () => {
  const id = location.hash.replace(/^#\/?/, '');
  renderSidebar(id);
  if (!TOOLS.some((t) => t.id === id)) renderHome();
});
search.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const first = TOOLS.find((t) => matches(t, search.value.trim()));
    if (first) { location.hash = '#/' + first.id; search.value = ''; search.blur(); }
  } else if (e.key === 'Escape') { search.value = ''; search.dispatchEvent(new Event('input')); search.blur(); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && !document.activeElement?.isContentEditable) {
    e.preventDefault();
    search.focus();
  }
});

const themeBtn = $('#themeBtn');
const syncThemeIcon = () => (themeBtn.textContent = document.documentElement.dataset.theme === 'dark' ? '☀' : '☾');
themeBtn.addEventListener('click', () => {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  localStorage.setItem('theme', t);
  syncThemeIcon();
});
syncThemeIcon();
$('#menuBtn').addEventListener('click', () => document.body.classList.toggle('nav-open'));

window.addEventListener('hashchange', route);
window.addEventListener('unhandledrejection', (e) => toast(e.reason?.message || 'Something went wrong', 'err'));
route();
