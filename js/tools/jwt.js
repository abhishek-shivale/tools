import { $, copyText, escapeHtml } from '../ui.js';
import { b64ToBytes } from './base64.js';

const SAMPLE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFkYSBMb3ZlbGFjZSIsInJvbGUiOiJhZG1pbiIsImlhdCI6MTcwMDAwMDAwMCwiZXhwIjo0MTAyNDQ0ODAwfQ.c2lnbmF0dXJlLW5vdC12ZXJpZmllZA';
const CLAIMS = { iss: 'Issuer', sub: 'Subject', aud: 'Audience', exp: 'Expires', nbf: 'Not before', iat: 'Issued at', jti: 'JWT ID' };

const decodePart = (p) => JSON.parse(new TextDecoder().decode(b64ToBytes(p)));

function rel(sec) {
  const diff = sec - Date.now() / 1000, a = Math.abs(diff);
  const [n, u] = a < 60 ? [a, 'second'] : a < 3600 ? [a / 60, 'minute'] : a < 86400 ? [a / 3600, 'hour'] : [a / 86400, 'day'];
  const s = `${Math.round(n)} ${u}${Math.round(n) === 1 ? '' : 's'}`;
  return diff >= 0 ? `in ${s}` : `${s} ago`;
}

export default function (root) {
  root.innerHTML = `
    <div class="pane"><div class="pane-h">Token <span class="spacer"></span><button class="btn sm" data-a="sample">Sample</button></div>
      <textarea id="tok" class="code" spellcheck="false" style="min-height:110px;word-break:break-all" placeholder="eyJhbGciOi…"></textarea></div>
    <div id="out" style="margin-top:1rem"></div>
    <p class="muted" style="font-size:.85rem;margin-top:1rem">Decoding only: the signature is <strong>not</strong> verified, because that needs the secret or public key. Never trust a token's contents just because it decodes.</p>`;
  const tok = $('#tok', root), out = $('#out', root);

  function run() {
    const raw = tok.value.trim().replace(/^Bearer\s+/i, '');
    if (!raw) { out.innerHTML = ''; return; }
    const parts = raw.split('.');
    if (parts.length < 2) { out.innerHTML = '<div class="error">A JWT has three parts separated by dots.</div>'; return; }
    let header, payload;
    try { header = decodePart(parts[0]); payload = decodePart(parts[1]); }
    catch (e) { out.innerHTML = `<div class="error">Could not decode: ${escapeHtml(e.message)}</div>`; return; }

    const now = Date.now() / 1000;
    let status = '<span class="status ok">No expiry claim</span>';
    if (typeof payload.exp === 'number') status = payload.exp < now ? `<span class="status err">✗ Expired ${rel(payload.exp)}</span>` : `<span class="status ok">✓ Valid until ${new Date(payload.exp * 1000).toLocaleString()} (${rel(payload.exp)})</span>`;
    if (typeof payload.nbf === 'number' && payload.nbf > now) status += ` · <span class="status err">Not active yet</span>`;

    const claims = Object.keys(payload).filter((k) => CLAIMS[k]).map((k) => {
      const v = payload[k];
      const shown = ['exp', 'nbf', 'iat'].includes(k) && typeof v === 'number' ? `${v} → ${new Date(v * 1000).toISOString()} (${rel(v)})` : JSON.stringify(v);
      return `<span class="k">${CLAIMS[k]} <code>${k}</code></span><span class="v">${escapeHtml(shown)}</span><span></span>`;
    }).join('');

    out.innerHTML = `
      <div class="row">${status} <span class="muted">· alg: <code>${escapeHtml(header.alg || '?')}</code></span></div>
      <div class="grid2">
        <div class="pane"><div class="pane-h">Header <span class="spacer"></span><button class="btn sm" data-copy="h">Copy</button></div><pre class="panel code" id="h" style="margin:0;overflow:auto">${escapeHtml(JSON.stringify(header, null, 2))}</pre></div>
        <div class="pane"><div class="pane-h">Payload <span class="spacer"></span><button class="btn sm" data-copy="p">Copy</button></div><pre class="panel code" id="p" style="margin:0;overflow:auto">${escapeHtml(JSON.stringify(payload, null, 2))}</pre></div>
      </div>
      ${claims ? `<h3 style="margin-top:1rem">Registered claims</h3><div class="kv">${claims}</div>` : ''}
      <h3 style="margin-top:1rem">Signature</h3><div class="panel code" style="word-break:break-all">${escapeHtml(parts[2] || '(none — unsecured token)')}</div>`;
  }

  tok.addEventListener('input', run);
  root.addEventListener('click', (e) => {
    const c = e.target.closest('[data-copy]');
    if (c) return copyText($('#' + c.dataset.copy, root).textContent);
    if (e.target.closest('[data-a="sample"]')) { tok.value = SAMPLE; run(); }
  });
}
