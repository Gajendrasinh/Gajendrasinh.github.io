// README.md mirrors the website. It is generated from the same content, so these checks
// fail when someone edits content/*.json and forgets to run `npm run readme`.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildReadme, readPalette } from '../scripts/readme.mjs';
import { loadContent } from '../scripts/lib/content.mjs';
import { esc } from '../src/templates/helpers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let files, readme, content;

before(async () => {
  files = await buildReadme(ROOT);
  readme = files['README.md'];
  content = await loadContent(path.join(ROOT, 'content'));
});

test('the committed README and its images match the content', async () => {
  for (const [file, expected] of Object.entries(files)) {
    const committed = await readFile(path.join(ROOT, file), 'utf8').catch(() => null);
    assert.equal(committed, expected, `${file} is out of date. Run: npm run readme`);
  }
});

test('the README has every section of the site, in the same order', () => {
  const positions = content.site.sections.map((id) => readme.indexOf(`<a id="${id}"></a>`));
  assert.ok(positions.every((position) => position > 0), 'a section is missing');
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
  for (const item of content.site.navigation.items) assert.ok(readme.includes(`<a href="#${item.section}">${item.label}</a>`));
});

test('every project, role, result, skill and certificate is in the README', () => {
  for (const item of content.projects.items) assert.ok(readme.includes(`<b>${esc(item.title)}</b>`), item.title);
  for (const item of content.experience.items) assert.ok(readme.includes(`<h3>${esc(item.year)}</h3>`), item.year);
  for (const item of content.results.items) assert.ok(readme.includes(esc(item.title.toLowerCase())), item.title);
  for (const item of content.skills.items) assert.ok(readme.includes(esc(item.name)), item.name);
  for (const item of content.certifications.items) assert.ok(readme.includes(esc(item.title)), item.title);
});

test('every image and local link in the README exists, and images have alt text', async () => {
  const refs = [...readme.matchAll(/(?:src|srcset|href)="([^"#]+)"/g)].map((m) => m[1]).filter((ref) => !/^(https?:|mailto:)/.test(ref));
  assert.ok(refs.length > 10);
  for (const ref of new Set(refs)) if (!(ref in files)) await access(path.join(ROOT, ref));
  for (const img of readme.match(/<img [^>]+>/g)) assert.match(img, / alt="[^"]+"/, img);
});

test('images come in a day and a night version that use the site colours', () => {
  const css = '  :root{--ink:#111111; --surface:#EEEEEE;}\n:root[data-theme="dark"]{--ink:#FAFAFA;}';
  assert.deepEqual(readPalette(css, 'light'), { ink: '#111111', surface: '#EEEEEE' });
  assert.deepEqual(readPalette(css, 'dark'), { ink: '#FAFAFA', surface: '#EEEEEE' });
  for (const name of ['hero', 'skills', 'results']) {
    assert.ok(readme.includes(`srcset="docs/readme/${name}-dark.svg"`) && readme.includes(`src="docs/readme/${name}-light.svg"`), name);
    assert.notEqual(files[`docs/readme/${name}-light.svg`], files[`docs/readme/${name}-dark.svg`]);
  }
});

test('markdown cannot mangle the content', () => {
  // A tilde pair in markdown text would strike the words between them; content is written as HTML instead.
  const markdownLines = readme.split('\n').filter((line) => /^(##|>)/.test(line));
  for (const line of markdownLines) assert.ok(!line.includes('~'), line);
  assert.ok(!/\{[a-zA-Z]+\}/.test(readme), 'an unresolved {token} is in the README');
});
