import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../scripts/build.mjs';
import { escapeHtml } from '../scripts/lib/render.mjs';

const FIXTURES = new URL('./fixtures/content', import.meta.url).pathname;

test('build turns a note into an HTML page with Open Graph tags', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'dist-'));
  assert.deepEqual(build({ contentDir: FIXTURES, outDir }), { notes: 2, bookmarks: 1 });

  const html = readFileSync(join(outDir, 'notes/ai/first-note/index.html'), 'utf8');
  assert.match(html, /<title>Перша нотатка<\/title>/);
  assert.match(html, /<meta property="og:url" content="https:\/\/oleksiisedun\.com\/notes\/ai\/first-note\/">/);
  assert.match(html, /<strong>жирним<\/strong>/);
  assert.match(html, /<h2>Розділ<\/h2>/);
});

test('build escapes raw HTML and drops the threads-break marker', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'dist-'));
  build({ contentDir: FIXTURES, outDir });
  const html = readFileSync(join(outDir, 'notes/ai/first-note/index.html'), 'utf8');
  assert.doesNotMatch(html, /<script>/);
  assert.doesNotMatch(html, /threads-break/);
});

test('build excludes drafts, copies images next to the note and writes listings', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'dist-'));
  build({ contentDir: FIXTURES, outDir });
  assert.equal(existsSync(join(outDir, 'notes/ai/hidden')), false);
  assert.equal(existsSync(join(outDir, 'notes/ai/first-note/diagram.png')), true);

  const notes = readFileSync(join(outDir, 'notes/index.html'), 'utf8');
  assert.ok(notes.indexOf('Новіша нотатка') < notes.indexOf('Перша нотатка'));
  assert.doesNotMatch(notes, /Чернетка/);

  const bookmarks = readFileSync(join(outDir, 'bookmarks/index.html'), 'utf8');
  assert.match(bookmarks, /<a href="https:\/\/example\.org\/article">Корисне посилання<\/a>/);
  assert.match(bookmarks, /Мій коментар до закладки/);
});

test('build copies the static directory first', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'dist-'));
  build({ contentDir: FIXTURES, outDir, staticDir: new URL('../src', import.meta.url).pathname });
  assert.equal(existsSync(join(outDir, 'index.html')), true);
  assert.equal(existsSync(join(outDir, 'sw.js')), true);
});

test('escapeHtml escapes quotes and angle brackets', () => {
  assert.equal(escapeHtml(`<a href="x">'&'</a>`), '&#60;a href=&#34;x&#34;&#62;&#39;&#38;&#39;&#60;/a&#62;');
});
