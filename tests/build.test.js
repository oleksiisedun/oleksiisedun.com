import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../scripts/build.mjs';
import { escapeHtml, renderMarkdown, slugify } from '../scripts/lib/render.mjs';
import { plural } from '../scripts/lib/strings.mjs';

const FIXTURES = new URL('./fixtures/content', import.meta.url).pathname;

test('build turns a note into an HTML page with Open Graph tags', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'dist-'));
  assert.deepEqual(build({ contentDir: FIXTURES, outDir }), { notes: 3, bookmarks: 1 });

  const html = readFileSync(join(outDir, 'notes/ai/first-note/index.html'), 'utf8');
  assert.match(html, /<title>~\/Notes\/ШІ\/Перша нотатка<\/title>/);
  assert.match(html, /<meta property="og:url" content="https:\/\/oleksiisedun\.com\/notes\/ai\/first-note\/">/);
  assert.match(html, /<strong>жирним<\/strong>/);
  assert.match(html, /<h2 id="розділ">Розділ<\/h2>/);
});

test('build escapes raw HTML and drops the threads-break marker', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'dist-'));
  build({ contentDir: FIXTURES, outDir });
  const html = readFileSync(join(outDir, 'notes/ai/first-note/index.html'), 'utf8');
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /&lt;script&gt;alert\(1\)/);
  assert.doesNotMatch(html, /threads-break/);
});

test('build excludes drafts, copies images next to the note and writes listings', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'dist-'));
  build({ contentDir: FIXTURES, outDir });
  assert.equal(existsSync(join(outDir, 'notes/ai/hidden')), false);
  assert.equal(existsSync(join(outDir, 'notes/ai/first-note/diagram.png')), true);

  const notes = readFileSync(join(outDir, 'notes/index.html'), 'utf8');
  assert.match(notes, /Новіша нотатка/);
  assert.match(notes, /Перша нотатка/);
  assert.doesNotMatch(notes, /Чернетка/);

  const bookmarks = readFileSync(join(outDir, 'bookmarks/index.html'), 'utf8');
  assert.match(
    bookmarks,
    /<a href="https:\/\/example\.org\/article" target="_blank" rel="noopener noreferrer">Корисне посилання<\/a>/,
  );
  assert.match(bookmarks, /Мій коментар до закладки/);
});

test('build copies the static directory first', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'dist-'));
  build({ contentDir: FIXTURES, outDir, staticDir: new URL('../src', import.meta.url).pathname });
  assert.equal(existsSync(join(outDir, 'index.html')), true);
  for (const file of ['index.html', '404.html']) {
    assert.match(readFileSync(join(outDir, file), 'utf8'), /"\/icons\/icon-192\.png\?v=[0-9a-f]{8}"/);
  }
});

test('escapeHtml escapes quotes and angle brackets', () => {
  assert.equal(escapeHtml(`<a href="x">'&'</a>`), '&#60;a href=&#34;x&#34;&#62;&#39;&#38;&#39;&#60;/a&#62;');
});

test('build writes the home page, category pages and a 404 page', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'dist-'));
  build({ contentDir: FIXTURES, outDir });

  const home = readFileSync(join(outDir, 'index.html'), 'utf8');
  assert.match(home, /<a class="card" href="\/notes\/ai\/"><span class="card-icon" aria-hidden="true">🤖<\/span>/);
  assert.match(home, /Нотатки про моделі та агентів/);
  assert.match(
    home,
    /<time datetime="2026-12-10">2026-12-10<\/time><a href="\/notes\/ai\/first-note\/" lang="uk">Перша нотатка<\/a><ul class="tags"><li>ai<\/li>/,
  );
  assert.match(home, /<h1>An Engineer's Personal Space<\/h1>/);
  assert.match(home, /<meta property="og:site_name" content="oleksiisedun\.com">/);
  for (const label of ['GitHub', 'Threads']) {
    assert.match(
      home,
      new RegExp(`<a href="https[^"]+" target="_blank" rel="noopener noreferrer" aria-label="${label}"[^>]*><svg`),
    );
  }
  assert.match(home, /<a href="mailto:[^"]+" aria-label="Email"[^>]*><svg/);

  const category = readFileSync(join(outDir, 'notes/medicine/index.html'), 'utf8');
  assert.match(category, /Новіша нотатка/);
  assert.match(category, /<title>~\/Notes\/Медицина<\/title>/);
  assert.match(category, /<h1><span aria-hidden="true">🩺<\/span> Медицина<\/h1>/);
  assert.match(category, /<p class="lead">Здоров’я та препарати<\/p>/);
  assert.doesNotMatch(category, /class="card" href="\/notes\/ai\/first-note\/"/);

  assert.match(readFileSync(join(outDir, '404.html'), 'utf8'), /<h1>404<\/h1>/);
});

test('note page has section tree, breadcrumbs, table of contents and a search marker', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'dist-'));
  build({ contentDir: FIXTURES, outDir });
  const html = readFileSync(join(outDir, 'notes/ai/first-note/index.html'), 'utf8');
  assert.match(html, /<a href="\/notes\/ai\/first-note\/" aria-current="page">Перша нотатка<\/a>/);
  assert.match(html, /class="breadcrumbs"/);
  assert.match(html, /<a href="#розділ">Розділ<\/a>/);
  assert.match(html, /data-pagefind-body lang="uk"/);
  assert.doesNotMatch(html, /Discuss on Threads/);
});

test('nested categories get their own pages, tree groups that open on the current page and a pager', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'dist-'));
  build({ contentDir: FIXTURES, outDir });

  const parent = readFileSync(join(outDir, 'notes/ai/index.html'), 'utf8');
  assert.match(parent, /Вступ до розділу <strong>ШІ<\/strong>/);
  assert.match(parent, /class="card" href="\/notes\/ai\/agents\/"/);
  assert.match(parent, /class="card" href="\/notes\/ai\/first-note\/"/);

  const child = readFileSync(join(outDir, 'notes/ai/agents/index.html'), 'utf8');
  assert.match(child, /<li><a href="\/notes\/ai\/">ШІ<\/a><\/li><li aria-current="page">Агенти<\/li>/);
  assert.match(
    child,
    /<details open><summary><a class="tree-category" href="\/notes\/ai\/agents\/" aria-current="page">/,
  );
  assert.doesNotMatch(child, /<details open><summary><a class="tree-category" href="\/notes\/medicine\/"/);
  assert.match(child, /<\/a><svg class="icon tree-chevron"/);
  assert.match(child, /rel="next"/);
  assert.match(child, /<main id="main" class="main-docs">/);
  assert.match(child, /class="docs-layout"/);

  const index = readFileSync(join(outDir, 'notes/index.html'), 'utf8');
  assert.match(index, /<aside class="tree"/);
  assert.doesNotMatch(index, /<details open>/);

  const nested = readFileSync(join(outDir, 'notes/ai/agents/nested/index.html'), 'utf8');
  assert.match(nested, /rel="prev"><span>Previous page<\/span><strong>« Агенти<\/strong>/);
  assert.match(nested, /rel="next"><span>Next page<\/span><strong>Перша нотатка »<\/strong>/);
});

test('note page links to the Threads discussion when the ledger has it', () => {
  const contentDir = mkdtempSync(join(tmpdir(), 'content-'));
  mkdirSync(join(contentDir, 'notes/ai'), { recursive: true });
  writeFileSync(join(contentDir, 'notes/ai/a.md'), '---\ntitle: A\ndate: 2026-01-01\n---\nText\n');
  writeFileSync(
    join(contentDir, 'threads.json'),
    JSON.stringify({ 'ai/a': { url: 'https://www.threads.com/@x/post/1' } }),
  );
  const outDir = mkdtempSync(join(tmpdir(), 'dist-'));
  build({ contentDir, outDir });
  const html = readFileSync(join(outDir, 'notes/ai/a/index.html'), 'utf8');
  assert.match(html, /href="https:\/\/www\.threads\.com\/@x\/post\/1"/);
});

test('slugify keeps Cyrillic letters and renderMarkdown de-duplicates heading ids', () => {
  assert.equal(slugify('Що таке ШІ?'), 'що-таке-ші');
  assert.equal(slugify('???'), 'section');
  const { toc, html } = renderMarkdown('## Тест\n\n### Тест\n\n#### Skipped\n');
  assert.deepEqual(toc, [
    { level: 2, id: 'тест', text: 'Тест' },
    { level: 3, id: 'тест-2', text: 'Тест' },
  ]);
  assert.match(html, /<h4 id="skipped">/);
});

test('renderMarkdown highlights known languages at build time and escapes unknown ones', () => {
  assert.match(renderMarkdown('```js\nconst a = 1;\n```').html, /<span class="hljs-keyword">const<\/span>/);
  assert.match(renderMarkdown('```nope\n<b>\n```').html, /&lt;b&gt;/);
});

test('plural picks the English form', () => {
  const forms = ['note', 'notes'];
  assert.deepEqual(
    [0, 1, 2, 11, 21].map((n) => plural(n, forms)),
    ['notes', 'note', 'notes', 'notes', 'notes'],
  );
});

test('build writes notes.json for the terminal and puts the terminal and Al on the home page', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'dist-'));
  build({ contentDir: FIXTURES, outDir });
  const { notes } = JSON.parse(readFileSync(join(outDir, 'notes.json'), 'utf8'));
  assert.deepEqual(notes[0], {
    title: 'Новіша нотатка',
    path: '/notes/medicine/newer/',
    date: '2026-12-12',
    categoryName: 'Медицина',
  });

  const home = readFileSync(join(outDir, 'index.html'), 'utf8');
  assert.match(home, /id="terminal"/);
  assert.match(home, /data-al data-greet/);
  assert.match(home, /css\/terminal\.css/);
  for (const action of ['minimize', 'maximize', 'close']) {
    assert.match(home, new RegExp(`data-window-action="${action}" aria-label="`));
  }
  assert.doesNotMatch(readFileSync(join(outDir, 'bookmarks/index.html'), 'utf8'), /data-window-action/);
  const note = readFileSync(join(outDir, 'notes/ai/first-note/index.html'), 'utf8');
  assert.doesNotMatch(note, /data-al/);
  assert.doesNotMatch(note, /id="terminal"/);
});
