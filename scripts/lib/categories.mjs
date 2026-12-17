// Category tree of the notes: builds it from entries and `_index.md` metadata, walks it in reading order. Pure.

import { DEFAULT_CATEGORY_ICON } from './strings.mjs';

/**
 * @typedef {import('./content.mjs').Entry} Entry
 * @typedef {import('./content.mjs').CategoryMeta} CategoryMeta
 * @typedef {object} CategoryNode
 * @property {string} path - E.g. `ham/gsm`.
 * @property {string} slug - Last path segment.
 * @property {string} title
 * @property {string} icon
 * @property {string} description
 * @property {string} intro - Raw Markdown from `_index.md`.
 * @property {CategoryNode[]} children - Sub-categories (non-empty ones only), sorted.
 * @property {Entry[]} notes - Notes directly in this category, newest first.
 * @property {number} total - Notes in this category and all below it.
 * @typedef {{ kind: 'category', node: CategoryNode } | { kind: 'note', note: Entry }} PageRef
 * @typedef {{ href: string, title: string }} PageLink
 */

/**
 * Site path of a category page.
 * @param {string} path - Category path, e.g. `ham/gsm`.
 * @returns {string} E.g. `/notes/ham/gsm/`.
 */
export const categoryHref = (path) => `/notes/${path}/`;

/**
 * Orders siblings: those with `order` first (ascending), then the rest by title.
 * @param {{ order: number|null, title: string }} a
 * @param {{ order: number|null, title: string }} b
 * @returns {number} Comparator result.
 */
const bySiblingOrder = (a, b) => {
  if (a.order !== null && b.order !== null && a.order !== b.order) return a.order - b.order;
  if (a.order !== null && b.order === null) return -1;
  if (a.order === null && b.order !== null) return 1;
  return a.title.localeCompare(b.title, 'uk');
};

/**
 * Builds the category tree.
 * @param {Entry[]} notes - Sorted newest first; the order is kept inside each category.
 * @param {Record<string, CategoryMeta>} metas - Category metadata keyed by path (missing ones are allowed).
 * @returns {CategoryNode[]} Root categories; categories without any note below them are left out.
 */
export const buildCategoryTree = (notes, metas) => {
  /** @type {Map<string, Entry[]>} */
  const byCategory = new Map();
  for (const note of notes) {
    const path = note.category ?? '';
    byCategory.set(path, [...(byCategory.get(path) ?? []), note]);
  }
  // Every folder that has notes, plus all of its ancestors.
  const paths = new Set();
  for (const path of byCategory.keys()) {
    const segments = path.split('/');
    for (let depth = 1; depth <= segments.length; depth++) paths.add(segments.slice(0, depth).join('/'));
  }

  /**
   * @param {string} path
   * @returns {CategoryNode} The node with its sorted subtree.
   */
  const build = (path) => {
    const meta = metas[path];
    const slug = path.split('/').at(-1) ?? path;
    const children = sortNodes(
      [...paths].filter(
        (other) => other.startsWith(`${path}/`) && other.split('/').length === path.split('/').length + 1,
      ),
    );
    const own = byCategory.get(path) ?? [];
    return {
      path,
      slug,
      title: meta?.title ?? slug,
      icon: meta?.icon ?? DEFAULT_CATEGORY_ICON,
      description: meta?.description ?? '',
      intro: meta?.intro ?? '',
      children,
      notes: own,
      total: own.length + children.reduce((sum, child) => sum + child.total, 0),
    };
  };
  /**
   * @param {string[]} siblingPaths
   * @returns {CategoryNode[]} Built nodes in sibling order.
   */
  const sortNodes = (siblingPaths) =>
    siblingPaths
      .map((path) => ({
        path,
        order: metas[path]?.order ?? null,
        title: metas[path]?.title ?? path.split('/').at(-1) ?? path,
      }))
      .sort(bySiblingOrder)
      .map((item) => build(item.path));
  return sortNodes([...paths].filter((path) => !path.includes('/')));
};

/**
 * Finds a node by category path.
 * @param {CategoryNode[]} tree
 * @param {string} path
 * @returns {CategoryNode|null} The node, or null.
 */
export const findCategory = (tree, path) => {
  for (const node of tree) {
    if (node.path === path) return node;
    if (path.startsWith(`${node.path}/`)) return findCategory(node.children, path);
  }
  return null;
};

/**
 * Lists the categories above and including a path, outermost first (for breadcrumbs).
 * @param {CategoryNode[]} tree
 * @param {string} path - Category path.
 * @returns {CategoryNode[]} E.g. HAM, GSM for `ham/gsm`.
 */
export const categoryTrail = (tree, path) => {
  const segments = path.split('/');
  return segments
    .map((_, depth) => findCategory(tree, segments.slice(0, depth + 1).join('/')))
    .filter((node) => node !== null);
};

/**
 * Flattens the tree into reading order: a category, then its sub-categories, then its notes (the order of the tree and the cards).
 * @param {CategoryNode[]} tree
 * @returns {PageRef[]} Every page of the notes section in the order the pager follows.
 */
export const flattenTree = (tree) =>
  tree.flatMap((node) => [
    /** @type {PageRef} */ ({ kind: 'category', node }),
    ...flattenTree(node.children),
    ...node.notes.map((note) => /** @type {PageRef} */ ({ kind: 'note', note })),
  ]);

/**
 * Link data of a page in the flat order.
 * @param {PageRef} ref
 * @returns {PageLink} Target and title.
 */
const toLink = (ref) =>
  ref.kind === 'category'
    ? { href: categoryHref(ref.node.path), title: ref.node.title }
    : { href: ref.note.path, title: ref.note.title };

/**
 * The previous and next page around a site path.
 * @param {PageRef[]} flat - From `flattenTree`.
 * @param {string} href - Site path of the current page.
 * @returns {{ prev: PageLink|null, next: PageLink|null }} Neighbours (null at the ends or for an unknown path).
 */
export const neighbours = (flat, href) => {
  const links = flat.map(toLink);
  const index = links.findIndex((link) => link.href === href);
  if (index === -1) return { prev: null, next: null };
  return { prev: links[index - 1] ?? null, next: links[index + 1] ?? null };
};
