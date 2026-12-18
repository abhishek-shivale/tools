// Every tool in the site. To add one: create js/tools/<id>.js exporting a default
// function render(root) (optionally returning a cleanup function) and list it here.

export const CATEGORIES = [
  { id: 'format', name: 'Formatters & Data' },
  { id: 'encode', name: 'Encode & Decode' },
  { id: 'generate', name: 'Generators' },
  { id: 'convert', name: 'Converters' },
  { id: 'text', name: 'Text' },
  { id: 'image', name: 'Images' },
];

export const TOOLS = [
  { id: 'json', cat: 'format', icon: '{ }', name: 'JSON Formatter', desc: 'Format, validate, minify and sort JSON.', keys: 'pretty print beautify validator lint' },
  { id: 'yaml-json', cat: 'format', icon: 'Y↔J', name: 'YAML ⇄ JSON', desc: 'Convert between YAML and JSON.', keys: 'yml convert' },
  { id: 'csv-json', cat: 'format', icon: 'CSV', name: 'CSV ⇄ JSON', desc: 'Convert CSV/TSV to JSON and back, with a table preview.', keys: 'tsv excel spreadsheet table' },
  { id: 'markdown', cat: 'format', icon: 'M↓', name: 'Markdown Preview', desc: 'Write Markdown, see it rendered, export HTML.', keys: 'md html render editor' },
  { id: 'diff', cat: 'format', icon: '±', name: 'Text Diff', desc: 'Compare two texts line by line.', keys: 'compare difference changes' },
  { id: 'regex', cat: 'format', icon: '.*', name: 'Regex Tester', desc: 'Test regular expressions with live highlighting and replace.', keys: 'regular expression match pattern' },

  { id: 'base64', cat: 'encode', icon: 'b64', name: 'Base64', desc: 'Encode and decode Base64 text or files.', keys: 'encode decode atob btoa' },
  { id: 'url', cat: 'encode', icon: '%20', name: 'URL Encode & Parse', desc: 'Encode/decode URLs and break them into parts.', keys: 'uri percent query string params' },
  { id: 'html-entities', cat: 'encode', icon: '&amp;', name: 'HTML Entities', desc: 'Escape and unescape HTML entities.', keys: 'escape unescape encode decode' },
  { id: 'jwt', cat: 'encode', icon: 'JWT', name: 'JWT Decoder', desc: 'Decode JSON Web Tokens and check expiry.', keys: 'token json web bearer auth' },
  { id: 'hash', cat: 'encode', icon: '#', name: 'Hash Generator', desc: 'MD5, SHA-1, SHA-256, SHA-384, SHA-512 and HMAC for text or files.', keys: 'checksum md5 sha digest hmac' },

  { id: 'uuid', cat: 'generate', icon: 'ID', name: 'UUID Generator', desc: 'Generate UUID v4 and v7 in bulk.', keys: 'guid unique id' },
  { id: 'password', cat: 'generate', icon: '***', name: 'Password Generator', desc: 'Strong random passwords and passphrases.', keys: 'random secure secret' },
  { id: 'qr', cat: 'generate', icon: '▣', name: 'QR Code Generator', desc: 'Make QR codes for text, links or Wi-Fi; download PNG or SVG.', keys: 'qrcode barcode wifi' },
  { id: 'lorem', cat: 'generate', icon: 'Aa', name: 'Lorem Ipsum', desc: 'Placeholder text by paragraphs, sentences or words.', keys: 'placeholder dummy text filler' },

  { id: 'timestamp', cat: 'convert', icon: '⏱', name: 'Timestamp Converter', desc: 'Unix time ⇄ human dates, in UTC and local time.', keys: 'epoch unix date time' },
  { id: 'number-base', cat: 'convert', icon: '0x', name: 'Number Base Converter', desc: 'Binary, octal, decimal, hex and any base 2–36.', keys: 'binary hex hexadecimal octal radix' },
  { id: 'color', cat: 'convert', icon: '◐', name: 'Color Converter', desc: 'HEX, RGB, HSL, HSV, CMYK, contrast and shades.', keys: 'colour picker hex rgb hsl palette' },
  { id: 'case', cat: 'convert', icon: 'aA', name: 'Case Converter', desc: 'camelCase, snake_case, kebab-case, Title Case and more.', keys: 'upper lower camel snake kebab pascal' },

  { id: 'counter', cat: 'text', icon: '123', name: 'Word Counter', desc: 'Count words, characters, lines and reading time.', keys: 'character count length' },
  { id: 'lines', cat: 'text', icon: '≡', name: 'Line Tools', desc: 'Sort, dedupe, trim, shuffle, number and join lines.', keys: 'sort unique duplicate remove empty' },

  { id: 'crop', cat: 'image', icon: '⛶', name: 'Image Cropper', desc: 'Crop, rotate and flip images with aspect-ratio presets.', keys: 'crop cut trim rotate flip photo' },
  { id: 'resize', cat: 'image', icon: '⤡', name: 'Image Resizer', desc: 'Resize by pixels or percent, keep aspect ratio.', keys: 'scale dimensions photo' },
  { id: 'image-convert', cat: 'image', icon: '⇆', name: 'Image Compressor & Converter', desc: 'Batch convert to JPEG/PNG/WebP and shrink file size.', keys: 'compress optimize webp jpg png format' },
  { id: 'image-base64', cat: 'image', icon: '⧉', name: 'Image ⇄ Base64', desc: 'Turn images into data URIs and back.', keys: 'data uri embed css' },
  { id: 'image-color', cat: 'image', icon: '⌖', name: 'Image Color Picker', desc: 'Pick colors from an image and extract its palette.', keys: 'eyedropper palette dominant colours' },
];
