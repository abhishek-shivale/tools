# Toolbox

A personal collection of 26 browser tools: JSON, YAML, CSV, Markdown, diff, regex, Base64,
URL, HTML entities, JWT, hashes, UUIDs, passwords, QR codes, lorem ipsum, timestamps, number
bases, colours, case conversion, word count, line tools, and image crop / resize / compress /
Base64 / colour picker.

Everything runs in the browser. There is no backend, no build step, no tracking, and nothing
you paste or upload is sent anywhere (the `_headers` security policy blocks outgoing requests).

## Deploy to Cloudflare Pages

**Option A: drag and drop (no Git).**
Cloudflare dashboard → Workers & Pages → Create → Pages → *Upload assets*. Give it a
project name and drop this whole folder (or the zip). You get a `*.pages.dev` URL.

**Option B: from GitHub (auto-deploys on every push).**
Push this folder to a GitHub repo, then Workers & Pages → Create → Pages → *Connect to Git*.
Use these settings:

| Setting | Value |
| --- | --- |
| Framework preset | None |
| Build command | *(leave empty)* |
| Build output directory | `/` |

**Option C: command line.**

```bash
npx wrangler pages deploy . --project-name toolbox
```

## Run locally

Any static server works, for example:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Opening `index.html` directly from disk will not work,
because browsers block ES modules on `file://` URLs.

## Add a tool

1. Create `js/tools/my-tool.js` exporting `default function (root) { … }`. Build the UI inside
   `root`. Return a cleanup function if you add global listeners or timers.
2. Add an entry to `js/registry.js`.

Shared helpers (copy, download, drop zone, image resize) are in `js/ui.js`.

## Layout

```
index.html        page shell
css/style.css     all styles (light + dark)
js/app.js         router, sidebar, search
js/registry.js    list of tools
js/ui.js          shared helpers
js/tools/*.js     one file per tool, loaded on demand
vendor/           marked (Markdown), js-yaml (YAML), qrcode-generator (QR) — all MIT
_headers          Cloudflare Pages security and cache headers
```

## Third-party code

- [marked](https://github.com/markedjs/marked) 18.4.2 (MIT), see `vendor/LICENSE-marked`
- [js-yaml](https://github.com/nodeca/js-yaml) 5.6.0 (MIT), see `vendor/LICENSE-js-yaml`
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4 (MIT, Kazuhiko Arase)
