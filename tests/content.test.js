import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildEntry, loadContent, parseDocument } from '../scripts/lib/content.mjs';

const FIXTURES = new URL('./fixtures/content', import.meta.url).pathname;

test('parseDocument splits frontmatter from body and keeps dates as strings', () => {
  const { data, body } = parseDocument('---\ntitle: A\ndate: 2026-01-02\n---\nText\n');
  assert.deepEqual(data, { title: 'A', date: '2026-01-02' });
  assert.equal(body, 'Text\n');
});

test('parseDocument without frontmatter returns the whole source as body', () => {
  assert.deepEqual(parseDocument('Just text'), { data: {}, body: 'Just text' });
});

test('buildEntry returns null for drafts', () => {
  assert.equal(buildEntry('note', '/x/a.md', 'ai', { data: { draft: true }, body: '' }), null);
});

test('buildEntry rejects invalid input with the file name in the message', () => {
  /**
   * @param {Record<string, unknown>} data
   * @returns {{ data: Record<string, unknown>, body: string }} A parsed document stub.
   */
  const doc = (data) => ({ data, body: '' });
  assert.throws(() => buildEntry('note', '/x/a.md', 'ai', doc({ date: '2026-01-01' })), /a\.md: missing "title"/);
  assert.throws(() => buildEntry('note', '/x/a.md', 'ai', doc({ title: 'T', date: '2026-13-45' })), /valid YYYY-MM-DD/);
  assert.throws(() => buildEntry('note', '/x/Bad Name.md', 'ai', doc({ title: 'T', date: '2026-01-01' })), /slug/);
  assert.throws(() => buildEntry('bookmark', '/x/a.md', null, doc({ title: 'T', date: '2026-01-01' })), /"url"/);
  assert.throws(
    () => buildEntry('note', '/x/a.md', 'ai', doc({ title: 'T', date: '2026-01-01', lang: 'fr' })),
    /"lang"/,
  );
  assert.throws(
    () => buildEntry('note', '/x/a.md', 'ai', doc({ title: 'T', date: '2026-01-01', tags: 'ai' })),
    /"tags"/,
  );
});

test('loadContent skips drafts, sorts newest first and builds paths', () => {
  const { notes, bookmarks } = loadContent(FIXTURES);
  assert.deepEqual(
    notes.map((note) => note.path),
    ['/notes/medicine/newer/', '/notes/ai/agents/nested/', '/notes/ai/first-note/'],
  );
  assert.equal(notes[0].threads, false);
  assert.equal(notes[2].lang, 'uk');
  assert.equal(notes[0].lang, 'en');
  assert.equal(notes[2].threads, true);
  assert.deepEqual(notes[2].tags, ['ai', 'test']);
  assert.equal(notes[1].category, 'ai/agents');
  assert.equal(notes[1].icon, '🧩');
  assert.equal(notes[2].icon, null);
  assert.deepEqual(
    bookmarks.map((bookmark) => bookmark.url),
    ['https://example.org/article'],
  );
});

test('loadContent returns empty lists when content directories are missing', () => {
  const empty = mkdtempSync(join(tmpdir(), 'content-'));
  assert.deepEqual(loadContent(empty), { notes: [], bookmarks: [], categories: {} });
});

test('loadContent rejects a category that is not a slug', () => {
  const dir = mkdtempSync(join(tmpdir(), 'content-'));
  mkdirSync(join(dir, 'notes', 'Bad Category'), { recursive: true });
  writeFileSync(join(dir, 'notes', 'Bad Category', 'a.md'), '---\ntitle: T\ndate: 2026-01-01\n---\n');
  assert.throws(() => loadContent(dir), /category must be a lowercase slug/);
});

test('loadContent reads _index.md of every category folder and does not treat it as a note', () => {
  const { notes, categories } = loadContent(FIXTURES);
  assert.deepEqual(Object.keys(categories).sort(), ['ai', 'ai/agents', 'medicine']);
  assert.deepEqual(categories.ai, {
    path: 'ai',
    title: 'ШІ',
    icon: '🤖',
    description: 'Нотатки про моделі та агентів',
    order: 1,
    intro: 'Вступ до розділу **ШІ**.',
  });
  assert.equal(
    notes.some((note) => note.slug === '_index'),
    false,
  );
});

test('loadContent validates category metadata and nested folder names', () => {
  const dir = mkdtempSync(join(tmpdir(), 'content-'));
  mkdirSync(join(dir, 'notes', 'ham', 'Bad Sub'), { recursive: true });
  assert.throws(() => loadContent(dir), /category must be a lowercase slug/);

  const bad = mkdtempSync(join(tmpdir(), 'content-'));
  mkdirSync(join(bad, 'notes', 'ham'), { recursive: true });
  writeFileSync(join(bad, 'notes', 'ham', '_index.md'), '---\norder: first\n---\n');
  assert.throws(() => loadContent(bad), /"order" must be a number/);
});
