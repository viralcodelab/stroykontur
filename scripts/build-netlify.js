import { copyFile, cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourcePublicDir = path.join(root, 'public');
const publishDir = path.join(root, 'dist');
const publicDataDir = path.join(publishDir, 'data');
const contentSource = path.join(root, 'data', 'site-content.json');
const contentTarget = path.join(publicDataDir, 'site-content.json');

await rm(publishDir, { recursive: true, force: true });
await cp(sourcePublicDir, publishDir, { recursive: true });
await mkdir(publicDataDir, { recursive: true });
await copyFile(contentSource, contentTarget);

// Keep the Node server's local fallback intact while publishing plain forms
// that Netlify can process if JavaScript is unavailable.
for (const filename of await readdir(publishDir)) {
  if (!filename.endsWith('.html')) continue;
  const file = path.join(publishDir, filename);
  const html = await readFile(file, 'utf8');
  const netlifyHtml = html.replaceAll(
    '<form action="/api/leads" method="post">',
    '<form name="lead" action="/thanks.html" method="post" data-netlify="true" netlify-honeypot="company_website"><input type="hidden" name="form-name" value="lead">'
  );
  if (netlifyHtml !== html) await writeFile(file, netlifyHtml);
}

console.log('Netlify static files prepared in dist/.');
