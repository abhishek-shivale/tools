import { $, copyText, download } from '../ui.js';

const SAMPLE = `# Example config
name: toolbox
version: 1.2
features:
  - json
  - yaml
server:
  host: localhost
  port: 8080
  tls: false
`;

export default async function (root) {
  const yaml = await import('../../vendor/js-yaml.mjs');
  root.innerHTML = `
    <div class="toolbar">
      <button class="btn primary" data-a="y2j">YAML → JSON</button>
      <button class="btn primary" data-a="j2y">JSON → YAML</button>
      <label>JSON indent <select id="indent"><option>2</option><option>4</option></select></label>
      <span class="spacer"></span>
      <button class="btn" data-a="sample">Sample</button>
      <button class="btn" data-a="clear">Clear</button>
    </div>
    <div id="err"></div>
    <div class="grid2">
      <div class="pane">
        <div class="pane-h">YAML <span class="spacer"></span><button class="btn sm" data-copy="#y">Copy</button><button class="btn sm" data-a="dy">Download</button></div>
        <textarea id="y" class="code tall" spellcheck="false" placeholder="key: value"></textarea>
      </div>
      <div class="pane">
        <div class="pane-h">JSON <span class="spacer"></span><button class="btn sm" data-copy="#j">Copy</button><button class="btn sm" data-a="dj">Download</button></div>
        <textarea id="j" class="code tall" spellcheck="false" placeholder='{"key": "value"}'></textarea>
      </div>
    </div>`;
  const y = $('#y', root), j = $('#j', root), err = $('#err', root);
  const fail = (m) => (err.innerHTML = `<div class="error" style="margin-bottom:.75rem"></div>`, err.firstChild.textContent = m);

  function y2j() {
    err.innerHTML = '';
    try {
      const docs = [];
      yaml.loadAll(y.value, (d) => docs.push(d));
      const v = docs.length > 1 ? docs : docs[0];
      j.value = JSON.stringify(v ?? null, null, +$('#indent', root).value);
    } catch (e) { fail('YAML error: ' + e.message); }
  }
  function j2y() {
    err.innerHTML = '';
    try { y.value = yaml.dump(JSON.parse(j.value), { lineWidth: -1, noRefs: true }); }
    catch (e) { fail('JSON error: ' + e.message); }
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-copy]');
    if (b) return copyText($(b.dataset.copy, root).value);
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'y2j') y2j();
    if (a === 'j2y') j2y();
    if (a === 'sample') { y.value = SAMPLE; y2j(); }
    if (a === 'clear') { y.value = j.value = ''; err.innerHTML = ''; }
    if (a === 'dy') download(y.value, 'data.yaml', 'text/yaml');
    if (a === 'dj') download(j.value, 'data.json', 'application/json');
  });
}
