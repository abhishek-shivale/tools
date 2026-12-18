import { $, copyText, download, debounce } from '../ui.js';

const SAMPLE = `# Hello Markdown

Write on the left, see the result on the right.

## Features
- **Bold**, *italic*, ~~strike~~ and \`inline code\`
- [Links](https://example.com)
- Tables and task lists

| Tool | Runs in |
| ---- | ------- |
| JSON | Browser |
| Crop | Browser |

- [x] Write markdown
- [ ] Export HTML

\`\`\`js
console.log('hello');
\`\`\`

> Quotes look like this.
`;

const PREVIEW_CSS = `body{font:15px/1.6 system-ui,sans-serif;color:#1b1f24;padding:1rem 1.25rem;margin:0;max-width:820px}
pre{background:#f1f3f6;padding:.8rem;border-radius:8px;overflow:auto}code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.9em}
:not(pre)>code{background:#f1f3f6;padding:.1em .35em;border-radius:4px}table{border-collapse:collapse}th,td{border:1px solid #dfe3e8;padding:.35rem .6rem}
blockquote{border-left:4px solid #c7cdd6;margin:0;padding-left:1rem;color:#5f6b78}img{max-width:100%}h1,h2{border-bottom:1px solid #e5e8ec;padding-bottom:.25em}`;

export default async function (root) {
  const { marked } = await import('../../vendor/marked.mjs');
  root.innerHTML = `
    <div class="toolbar">
      <button class="btn" data-a="sample">Sample</button>
      <button class="btn" data-a="clear">Clear</button>
      <span class="spacer"></span>
      <button class="btn" data-a="copy">Copy HTML</button>
      <button class="btn" data-a="dl-html">Download .html</button>
      <button class="btn" data-a="dl-md">Download .md</button>
    </div>
    <div class="grid2">
      <div class="pane"><div class="pane-h">Markdown</div><textarea id="md" class="code tall" spellcheck="false"></textarea></div>
      <div class="pane"><div class="pane-h">Preview</div>
        <iframe id="pv" sandbox="allow-popups allow-popups-to-escape-sandbox" title="Markdown preview" style="flex:1;min-height:380px;border:1px solid var(--border);border-radius:8px;background:#fff"></iframe>
      </div>
    </div>`;
  const md = $('#md', root), pv = $('#pv', root);
  const KEY = 'toolbox.markdown';
  md.value = localStorage.getItem(KEY) ?? SAMPLE;
  let html = '';
  const render = () => {
    html = marked.parse(md.value, { gfm: true });
    // The preview iframe is sandboxed without scripts, so raw HTML in the markdown cannot run code.
    pv.srcdoc = `<!doctype html><meta charset="utf-8"><base target="_blank"><style>${PREVIEW_CSS}</style>${html}`;
    localStorage.setItem(KEY, md.value);
  };
  md.addEventListener('input', debounce(render, 150));
  render();

  root.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'sample') { md.value = SAMPLE; render(); }
    if (a === 'clear') { md.value = ''; render(); md.focus(); }
    if (a === 'copy') copyText(html);
    if (a === 'dl-md') download(md.value, 'document.md', 'text/markdown');
    if (a === 'dl-html') download(`<!doctype html>\n<html><head><meta charset="utf-8"><title>Document</title><style>${PREVIEW_CSS}</style></head><body>\n${html}</body></html>`, 'document.html', 'text/html');
  });
}
