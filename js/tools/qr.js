import { $, download, canvasToBlob, debounce, escapeHtml } from '../ui.js';

export default async function (root) {
  const { default: qrcode } = await import('../../vendor/qrcode.mjs');
  // The library encodes Latin-1 by default; use UTF-8 so emoji and non-English text work.
  qrcode.stringToBytes = (s) => Array.from(new TextEncoder().encode(s));

  root.innerHTML = `
    <div class="grid2">
      <div>
        <div class="toolbar"><span class="seg" id="kind"><button class="on" data-k="text">Text / URL</button><button data-k="wifi">Wi-Fi</button><button data-k="email">Email</button></span></div>
        <div data-for="text"><textarea id="text" spellcheck="false" style="min-height:110px">https://example.com</textarea></div>
        <div data-for="wifi" hidden>
          <label class="field"><span>Network name (SSID)</span><input id="ssid" type="text"></label>
          <label class="field"><span>Password</span><input id="wpass" type="text"></label>
          <div class="row"><label>Security <select id="wsec"><option>WPA</option><option>WEP</option><option value="nopass">None</option></select></label>
            <label><input type="checkbox" id="whid"> Hidden network</label></div>
        </div>
        <div data-for="email" hidden>
          <label class="field"><span>To</span><input id="eto" type="text" placeholder="name@example.com"></label>
          <label class="field"><span>Subject</span><input id="esub" type="text"></label>
          <label class="field"><span>Body</span><textarea id="ebody" style="min-height:80px"></textarea></label>
        </div>
        <div class="panel" style="margin-top:.75rem">
          <div class="row"><label>Size <input type="range" id="size" min="128" max="1024" step="32" value="320"> <span id="sizev">320</span>px</label></div>
          <div class="row">
            <label>Error correction <select id="ec"><option value="L">Low (7%)</option><option value="M" selected>Medium (15%)</option><option value="Q">Quartile (25%)</option><option value="H">High (30%)</option></select></label>
            <label>Margin <input type="number" id="margin" min="0" max="10" value="4" style="width:4em"></label>
          </div>
          <div class="row"><label>Foreground <input type="color" id="fg" value="#000000"></label><label>Background <input type="color" id="bg" value="#ffffff"></label>
            <label><input type="checkbox" id="transparent"> Transparent background</label></div>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;align-items:center;gap:.75rem">
        <canvas id="cv" class="checker" style="max-width:100%;border-radius:8px;border:1px solid var(--border)"></canvas>
        <div id="info" class="muted" style="font-size:.85rem"></div>
        <div class="row"><button class="btn primary" data-a="png">Download PNG</button><button class="btn" data-a="svg">Download SVG</button></div>
      </div>
    </div>`;

  let kind = 'text', qr = null;
  const cv = $('#cv', root);
  const v = (id) => $('#' + id, root).value;
  const esc = (s) => s.replace(/([\\;,:"])/g, '\\$1');

  function payload() {
    if (kind === 'wifi') return `WIFI:T:${v('wsec')};S:${esc(v('ssid'))};${v('wsec') !== 'nopass' ? `P:${esc(v('wpass'))};` : ''}${$('#whid', root).checked ? 'H:true;' : ''};`;
    if (kind === 'email') {
      const q = new URLSearchParams();
      if (v('esub')) q.set('subject', v('esub'));
      if (v('ebody')) q.set('body', v('ebody'));
      return `mailto:${v('eto')}${q.toString() ? '?' + q.toString().replace(/\+/g, '%20') : ''}`;
    }
    return v('text');
  }

  function draw() {
    $('#sizev', root).textContent = v('size');
    const data = payload();
    const ctx = cv.getContext('2d');
    if (!data) { qr = null; cv.width = cv.height = +v('size'); ctx.clearRect(0, 0, cv.width, cv.height); $('#info', root).textContent = 'Enter something to encode.'; return; }
    try {
      qr = qrcode(0, v('ec'));
      qr.addData(data);
      qr.make();
    } catch (e) {
      qr = null;
      $('#info', root).innerHTML = `<span class="status err">Too much data for a QR code (${escapeHtml(String(e.message || e))})</span>`;
      return;
    }
    const n = qr.getModuleCount(), m = +v('margin'), total = n + m * 2;
    const size = +v('size'), cell = size / total;
    cv.width = cv.height = size;
    ctx.clearRect(0, 0, size, size);
    if (!$('#transparent', root).checked) { ctx.fillStyle = v('bg'); ctx.fillRect(0, 0, size, size); }
    ctx.fillStyle = v('fg');
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++)
      if (qr.isDark(r, c)) ctx.fillRect(Math.floor((c + m) * cell), Math.floor((r + m) * cell), Math.ceil(cell), Math.ceil(cell));
    $('#info', root).textContent = `${n}×${n} modules · ${new TextEncoder().encode(data).length} bytes`;
  }

  function svg() {
    const n = qr.getModuleCount(), m = +v('margin'), t = n + m * 2;
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
    const bg = $('#transparent', root).checked ? '' : `<rect width="100%" height="100%" fill="${v('bg')}"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${t} ${t}" width="${v('size')}" height="${v('size')}" shape-rendering="crispEdges">${bg}<path fill="${v('fg')}" d="${d}"/></svg>`;
  }

  root.addEventListener('click', async (e) => {
    const k = e.target.closest('[data-k]');
    if (k) {
      kind = k.dataset.k;
      root.querySelectorAll('#kind button').forEach((b) => b.classList.toggle('on', b === k));
      root.querySelectorAll('[data-for]').forEach((el) => (el.hidden = el.dataset.for !== kind));
      draw();
    }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (!qr || !a) return;
    if (a === 'png') download(await canvasToBlob(cv), 'qrcode.png');
    if (a === 'svg') download(svg(), 'qrcode.svg', 'image/svg+xml');
  });
  root.addEventListener('input', debounce(draw, 60));
  draw();
}
