import {
  readdir,
  readFile,
  writeFile,
  mkdir,
  copyFile,
} from 'node:fs/promises';
import { marked } from 'marked';
const pages = (await readdir('docs')).filter((f) => f.endsWith('.md')).sort();
await mkdir('docs/_site', { recursive: true });
const links = pages
  .map(
    (p) =>
      `<a href="${p.replace('.md', '.html')}">${p.replace('.md', '').replaceAll('-', ' ')}</a>`,
  )
  .join(' ');
for (const page of pages) {
  const content = await marked.parse(await readFile(`docs/${page}`, 'utf8'));
  const linkedContent = content.replace(
    /href="([^"#]+)\.md(#[^"]*)?"/g,
    (match, path, hash = '') =>
      /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(path)
        ? match
        : `href="${path}.html${hash}"`,
  );
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TxWardKit · ${page.replace('.md', '')}</title><style>body{background:#101c30;color:#d5dbe5;font:17px/1.65 system-ui;max-width:960px;margin:auto;padding:2rem}a{color:#59d5df}nav{display:flex;gap:1rem;flex-wrap:wrap}pre{overflow:auto;background:#19283e;padding:1rem}code{font-size:.9em}table{border-collapse:collapse}td,th{padding:.5rem;border:1px solid #566276}</style><header><img src="logo.svg" width="48" alt=""><strong>TxWardKit</strong><p>Inspect before you sign.</p><nav>${links}</nav></header><main>${linkedContent}</main></html>`;
  await writeFile(`docs/_site/${page.replace('.md', '.html')}`, html);
}
await copyFile('docs/logo.svg', 'docs/_site/logo.svg');
console.log(`Built ${pages.length} documentation pages.`);
