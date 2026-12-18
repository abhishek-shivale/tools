import { $, copyText, escapeHtml } from '../ui.js';

function relative(ms) {
  const diff = (ms - Date.now()) / 1000, a = Math.abs(diff);
  const units = [[31536000, 'year'], [2592000, 'month'], [86400, 'day'], [3600, 'hour'], [60, 'minute'], [1, 'second']];
  const [s, u] = units.find(([s]) => a >= s) || [1, 'second'];
  return new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' }).format(Math.round(diff / s), u);
}

// Guess the unit from the number of digits: 10 → seconds, 13 → ms, 16 → µs, 19 → ns.
function toMs(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return [NaN, ''];
  const digits = String(Math.trunc(Math.abs(n))).length;
  if (digits <= 11) return [n * 1000, 'seconds'];
  if (digits <= 14) return [n, 'milliseconds'];
  if (digits <= 17) return [n / 1000, 'microseconds'];
  return [n / 1e6, 'nanoseconds'];
}

const pad = (n) => String(n).padStart(2, '0');
const localInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

export default function (root) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  root.innerHTML = `
    <div class="panel" style="display:flex;flex-wrap:wrap;gap:1.5rem;align-items:center">
      <div><div class="label">Current Unix time (s)</div><div id="now" class="mono" style="font-size:1.6rem;font-weight:700"></div></div>
      <div><div class="label">Milliseconds</div><div id="nowms" class="mono" style="font-size:1.1rem"></div></div>
      <button class="btn" data-a="copynow">Copy</button>
      <button class="btn" data-a="usenow">Use now ↓</button>
    </div>
    <div class="grid2" style="margin-top:1rem">
      <div class="panel">
        <h3>Timestamp → date</h3>
        <div class="row"><input id="ts" class="code" style="flex:1" placeholder="1700000000 or 1700000000000"></div>
        <div id="ts-out" class="kv"></div>
      </div>
      <div class="panel">
        <h3>Date → timestamp</h3>
        <div class="row"><input id="dt" type="datetime-local" step="1" style="flex:1"></div>
        <div class="row"><input id="dtstr" class="code" style="flex:1" placeholder="…or type any date: 2026-01-31 14:00 UTC, ISO 8601, RFC 2822"></div>
        <div id="dt-out" class="kv"></div>
        <p class="muted" style="font-size:.85rem;margin:.5rem 0 0">The date picker uses your time zone: ${escapeHtml(tz)}.</p>
      </div>
    </div>`;

  const row = (k, v) => `<span class="k">${k}</span><span class="v">${escapeHtml(v)}</span><button class="btn sm" data-val="${escapeHtml(v)}">Copy</button>`;

  function fromTs() {
    const raw = $('#ts', root).value.trim(), out = $('#ts-out', root);
    if (!raw) { out.innerHTML = ''; return; }
    const [ms, unit] = toMs(raw);
    const d = new Date(ms);
    if (isNaN(d)) { out.innerHTML = '<span class="status err" style="grid-column:1/-1">Not a valid timestamp</span>'; return; }
    out.innerHTML = `<span class="muted" style="grid-column:1/-1;font-size:.85rem">Read as ${unit}</span>` +
      row('UTC', d.toUTCString()) + row('ISO 8601', d.toISOString()) +
      row('Local', d.toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'long' })) + row('Relative', relative(ms)) +
      row('Seconds', String(Math.floor(ms / 1000))) + row('Milliseconds', String(Math.round(ms)));
  }

  function fromDate(d) {
    const out = $('#dt-out', root);
    if (!d || isNaN(d)) { out.innerHTML = d === null ? '' : '<span class="status err" style="grid-column:1/-1">Could not read that date</span>'; return; }
    out.innerHTML = row('Seconds', String(Math.floor(d.getTime() / 1000))) + row('Milliseconds', String(d.getTime())) + row('ISO 8601', d.toISOString()) + row('UTC', d.toUTCString()) + row('Relative', relative(d.getTime()));
  }

  const tick = () => { const n = Date.now(); $('#now', root).textContent = Math.floor(n / 1000); $('#nowms', root).textContent = n; };
  tick();
  const timer = setInterval(tick, 1000);

  $('#ts', root).addEventListener('input', fromTs);
  $('#dt', root).addEventListener('input', (e) => { $('#dtstr', root).value = ''; fromDate(e.target.value ? new Date(e.target.value) : null); });
  $('#dtstr', root).addEventListener('input', (e) => fromDate(e.target.value.trim() ? new Date(e.target.value) : null));
  root.addEventListener('click', (e) => {
    const v = e.target.closest('[data-val]');
    if (v) return copyText(v.dataset.val);
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'copynow') copyText(String(Math.floor(Date.now() / 1000)));
    if (a === 'usenow') {
      const now = new Date();
      $('#ts', root).value = Math.floor(now / 1000); fromTs();
      $('#dt', root).value = localInput(now); fromDate(now);
    }
  });
  $('#ts', root).value = Math.floor(Date.now() / 1000);
  fromTs();
  $('#dt', root).value = localInput(new Date());
  fromDate(new Date($('#dt', root).value));
  return () => clearInterval(timer);
}
