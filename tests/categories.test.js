import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCategoryTree, categoryTrail, findCategory, flattenTree, neighbours } from '../scripts/lib/categories.mjs';

/**
 * @param {string} category
 * @param {string} slug
 * @param {string} date
 * @returns {import('../scripts/lib/content.mjs').Entry} A note stub.
 */
const note = (category, slug, date) => ({
  kind: 'note',
  slug,
  category,
  path: `/notes/${category}/${slug}/`,
  dir: '',
  title: slug,
  date,
  tags: [],
  description: '',
  icon: null,
  url: null,
  threads: true,
  body: '',
});

/**
 * @param {string} path
 * @param {Partial<import('../scripts/lib/content.mjs').CategoryMeta>} [extra]
 * @returns {import('../scripts/lib/content.mjs').CategoryMeta} Category metadata stub.
 */
const meta = (path, extra = {}) => ({
  path,
  title: null,
  icon: null,
  description: '',
  order: null,
  intro: '',
  ...extra,
});

const notes = [note('ham/gsm', 'a', '2026-03-01'), note('ham', 'b', '2026-02-01'), note('it', 'c', '2026-01-01')];
const metas = {
  ham: meta('ham', { title: 'HAM', order: 2 }),
  'ham/gsm': meta('ham/gsm', { title: 'GSM' }),
  it: meta('it', { order: 1 }),
};

test('buildCategoryTree nests categories, counts notes and sorts siblings by order then title', () => {
  const tree = buildCategoryTree(notes, metas);
  assert.deepEqual(
    tree.map((node) => [node.path, node.total]),
    [
      ['it', 1],
      ['ham', 2],
    ],
  );
  assert.equal(tree[1].children[0].path, 'ham/gsm');
  assert.equal(tree[1].children[0].title, 'GSM');
  assert.equal(tree[0].title, 'it');
});

test('buildCategoryTree leaves out folders that have no notes below them', () => {
  const tree = buildCategoryTree(notes, { ...metas, empty: meta('empty'), 'ham/none': meta('ham/none') });
  assert.equal(findCategory(tree, 'empty'), null);
  assert.equal(findCategory(tree, 'ham/none'), null);
});

test('buildCategoryTree creates a parent that only holds sub-categories', () => {
  const tree = buildCategoryTree([note('a/b', 'x', '2026-01-01')], {});
  assert.deepEqual([tree[0].path, tree[0].notes.length, tree[0].children[0].path], ['a', 0, 'a/b']);
});

test('categoryTrail lists the categories from the root down', () => {
  const tree = buildCategoryTree(notes, metas);
  assert.deepEqual(
    categoryTrail(tree, 'ham/gsm').map((node) => node.title),
    ['HAM', 'GSM'],
  );
});

test('flattenTree and neighbours follow reading order: category, its sub-categories, then its notes', () => {
  const flat = flattenTree(buildCategoryTree(notes, metas));
  assert.deepEqual(
    flat.map((ref) => (ref.kind === 'category' ? ref.node.path : ref.note.path)),
    ['it', '/notes/it/c/', 'ham', 'ham/gsm', '/notes/ham/gsm/a/', '/notes/ham/b/'],
  );
  assert.deepEqual(neighbours(flat, '/notes/ham/gsm/a/'), {
    prev: { href: '/notes/ham/gsm/', title: 'GSM' },
    next: { href: '/notes/ham/b/', title: 'b' },
  });
  assert.equal(neighbours(flat, '/notes/it/').prev, null);
  assert.equal(neighbours(flat, '/notes/ham/b/').next, null);
  assert.deepEqual(neighbours(flat, '/nowhere/'), { prev: null, next: null });
});
