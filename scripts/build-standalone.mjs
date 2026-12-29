import { readFile, writeFile, stat, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAst } from 'vite';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distRoot = path.join(projectRoot, 'dist');
const outputPath = path.resolve(projectRoot, '..', '直接玩.html');
const mimeTypes = {
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
};

function attributes(tag) {
  const result = new Map();
  const pattern = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const match of tag.matchAll(pattern)) {
    result.set(match[1].toLowerCase(), (match[2] ?? match[3] ?? match[4] ?? '').replace(/&amp;/gi, '&'));
  }
  return result;
}

function localFile(reference, relativeTo = path.join(distRoot, 'index.html')) {
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(reference)) {
    throw new Error(`離線 HTML 不可保留外部檔案：${reference}`);
  }
  const pathname = decodeURIComponent(reference.split(/[?#]/, 1)[0]);
  const resolved = pathname.startsWith('/')
    ? path.resolve(distRoot, `.${pathname}`)
    : path.resolve(path.dirname(relativeTo), pathname);
  const relative = path.relative(distRoot, resolved);
  if (relative.startsWith(`..${path.sep}`) || relative === '..' || path.isAbsolute(relative)) {
    throw new Error(`檔案不在 dist 內：${reference}`);
  }
  return resolved;
}

async function dataUrl(filename) {
  const mime = mimeTypes[path.extname(filename).toLowerCase()];
  if (!mime) throw new Error(`未支援內嵌此檔案格式：${filename}`);
  return `data:${mime};base64,${(await readFile(filename)).toString('base64')}`;
}

async function replaceAsync(source, pattern, replacer) {
  const matches = [...source.matchAll(pattern)];
  const replacements = await Promise.all(matches.map(match => replacer(match)));
  for (let index = matches.length - 1; index >= 0; index--) {
    const match = matches[index];
    source = source.slice(0, match.index) + replacements[index] + source.slice(match.index + match[0].length);
  }
  return source;
}

function assertBundledJavaScript(source, filename) {
  const stack = [parseAst(source, { sourceType: 'module' }, filename)];
  while (stack.length) {
    const node = stack.pop();
    if (!node || typeof node !== 'object') continue;
    if (node.type === 'ImportDeclaration' || node.type === 'ImportExpression' ||
        ((node.type === 'ExportNamedDeclaration' || node.type === 'ExportAllDeclaration') && node.source)) {
      throw new Error(`仍有未打包的靜態或動態 import：${filename}。請先輸出不含分割 chunks 的 bundle。`);
    }
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) stack.push(...value);
      else if (value && typeof value === 'object') stack.push(value);
    }
  }
}

// Scan whole @import rules so semicolons inside the Google Fonts URL are retained.
function removeRemoteFonts(source, filename) {
  let output = '';
  let last = 0;
  for (let index = 0; index < source.length; index++) {
    if (source.startsWith('/*', index)) {
      const end = source.indexOf('*/', index + 2);
      index = end === -1 ? source.length : end + 1;
      continue;
    }
    if (source[index] === '"' || source[index] === "'") {
      const quote = source[index++];
      for (; index < source.length; index++) {
        if (source[index] === '\\') index++;
        else if (source[index] === quote) break;
      }
      continue;
    }
    if (!/^@import\b/i.test(source.slice(index, index + 8))) continue;
    const start = index;
    let quote = null;
    let parentheses = 0;
    for (; index < source.length; index++) {
      const char = source[index];
      if (char === '\\') { index++; continue; }
      if (quote) { if (char === quote) quote = null; continue; }
      if (char === '"' || char === "'") quote = char;
      else if (char === '(') parentheses++;
      else if (char === ')') parentheses--;
      else if (char === ';' && parentheses === 0) break;
    }
    const rule = source.slice(start, index + 1);
    const urlMatch = rule.match(/^@import\s+(?:url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)|"([^"]*)"|'([^']*)')/i);
    const reference = urlMatch?.slice(1).find(value => value !== undefined)?.trim();
    if (!reference || !/^https?:\/\/fonts\.googleapis\.com(?:\/|$)/i.test(reference)) {
      throw new Error(`CSS 仍有未內嵌的 @import：${filename}：${rule}`);
    }
    output += source.slice(last, start);
    last = index + 1;
  }
  return output + source.slice(last);
}

async function inlineCss(filename) {
  const css = removeRemoteFonts(await readFile(filename, 'utf8'), filename);
  const embedded = await replaceAsync(css, /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/gi, async match => {
    const reference = (match[1] ?? match[2] ?? match[3]).trim();
    if (/^(?:data:|#)/i.test(reference)) return match[0];
    return `url("${await dataUrl(localFile(reference, filename))}")`;
  });
  return embedded.replace(/<\/style/gi, '<\\/style');
}

const escapeScript = source => source.replace(/<\/script/gi, '<\\/script');
let html = await readFile(path.join(distRoot, 'index.html'), 'utf8');
const { version } = JSON.parse(await readFile(path.join(projectRoot, 'package.json'), 'utf8'));
// Resolve HTML links before inserting bundle text, whose strings may contain HTML.
html = await replaceAsync(html, /<link\b([^>]*?)\/?\s*>/gi, async match => {
  const attrs = attributes(match[1]);
  const rel = (attrs.get('rel') || '').toLowerCase().split(/\s+/);
  if (rel.includes('stylesheet')) {
    if (!attrs.has('href')) throw new Error('樣式表缺少 href。');
    const media = attrs.has('media') ? ` media="${attrs.get('media').replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"` : '';
    return `<style${media}>\n${await inlineCss(localFile(attrs.get('href')))}\n</style>`;
  }
  if (rel.includes('icon')) {
    if (!attrs.has('href')) throw new Error('圖示缺少 href。');
    const reference = attrs.get('href');
    const embedded = reference.startsWith('data:') ? reference : await dataUrl(localFile(reference));
    return `<link rel="icon" href="${embedded}" />`;
  }
  if (rel.some(value => ['modulepreload', 'preload', 'prefetch', 'preconnect', 'dns-prefetch'].includes(value))) return '';
  if (attrs.has('href')) throw new Error(`HTML 仍有未處理的 link：${attrs.get('href')}`);
  return match[0];
});

let scriptCount = 0;
html = await replaceAsync(html, /<script\b([^>]*?)>([\s\S]*?)<\/script\s*>/gi, async match => {
  const attrs = attributes(match[1]);
  if (attrs.has('type') && !['module', 'text/javascript', 'application/javascript'].includes(attrs.get('type').toLowerCase())) return match[0];
  const filename = attrs.has('src') ? localFile(attrs.get('src')) : 'dist/index.html inline script';
  const source = attrs.has('src') ? await readFile(filename, 'utf8') : match[2];
  assertBundledJavaScript(source, filename);
  scriptCount++;
  return `<script type="module">\n${escapeScript(source)}\n</script>`;
});
if (!scriptCount) throw new Error('dist/index.html 沒有可內嵌的遊戲 JavaScript；請先執行 npm run build。');

const imageNames = (await readdir(path.join(projectRoot, 'public', 'assets'))).filter(name => /\.(png|jpe?g|webp|avif|gif|svg)$/i.test(name)).sort();
const assets = Object.fromEntries(await Promise.all(imageNames.map(async name => [
  name, await dataUrl(path.join(projectRoot, 'public', 'assets', name)),
])));
const assetScript = `<script>window.__ACADEMY_ASSETS__=${JSON.stringify(assets).replace(/</g, '\\u003c')};</script>\n`;
const firstScript = html.search(/<script\b/i);
html = html.slice(0, firstScript) + assetScript + html.slice(firstScript);
const stamp = `\n<!-- Generated standalone v${version} · ${new Date().toISOString()} · rebuild with scripts/build-standalone.mjs -->`;
html = html.replace(/<!doctype\s+html\s*>/i, doctype => doctype + stamp);

await writeFile(outputPath, html, 'utf8');
const bytes = (await stat(outputPath)).size;
console.log(`${outputPath} (${(bytes / 1024 / 1024).toFixed(2)} MiB / ${bytes.toLocaleString('en-US')} bytes)`);
