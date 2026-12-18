// Reads Markdown content (notes and bookmarks) from `content/` and validates its frontmatter.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { CORE_SCHEMA, load } from 'js-yaml';
import { NOTE_LANGS, UI } from './strings.mjs';

/** Manual split marker for the Threads splitter (stage 4); never rendered on the site. */
export const THREADS_BREAK = '<!-- threads-break -->';

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
/** File inside a category folder that holds the category's own metadata (title, icon, description, intro). */
const CATEGORY_FILE = '_index.md';

/**
 * @typedef {object} Entry
 * @property {'note'|'bookmark'} kind
 * @property {string} slug - File name without `.md`.
 * @property {string|null} category - Directory path under `notes/`, e.g. `ham` or `ham/gsm` (null for bookmarks).
 * @property {string} path - Site path with leading and trailing slash.
 * @property {string} dir - Source directory (images live next to the note).
 * @property {string} title
 * @property {string} date - ISO `YYYY-MM-DD`.
 * @property {string} lang - Language of the text (`NOTE_LANGS`); the site language unless frontmatter says otherwise.
 * @property {string[]} tags
 * @property {string} description
 * @property {string|null} icon - Emoji shown on cards (notes only; the default lives in `strings.mjs`).
 * @property {string|null} url - Original link (bookmarks only).
 * @property {boolean} threads - False when the note must not be published to Threads.
 * @property {string} body - Raw Markdown without frontmatter.
 */

/**
 * @typedef {object} CategoryMeta
 * @property {string} path - Directory path under `notes/`, e.g. `ham/gsm`.
 * @property {string|null} title - Display name (null: the last path segment is used).
 * @property {string|null} icon - Emoji.
 * @property {string} description
 * @property {number|null} order - Sort key among siblings (null: sorted by title after the ordered ones).
 * @property {string} intro - Raw Markdown shown on the category page.
 */

/**
 * Splits a Markdown file into frontmatter data and body.
 * @param {string} source - Raw file contents.
 * @returns {{ data: Record<string, unknown>, body: string }} Parsed frontmatter (empty if absent) and body.
 */
export const parseDocument = (source) => {
  const match = source.match(FRONTMATTER);
  if (!match) return { data: {}, body: source };
  const data = load(match[1], { schema: CORE_SCHEMA }) ?? {};
  if (typeof data !== 'object' || Array.isArray(data)) throw new Error('Frontmatter must be a YAML mapping');
  return { data: /** @type {Record<string, unknown>} */ (data), body: match[2] };
};

/**
 * Builds a validated entry from a parsed document, or null for drafts.
 * @param {'note'|'bookmark'} kind
 * @param {string} file - Absolute path of the `.md` file (used for the slug and error messages).
 * @param {string|null} category
 * @param {{ data: Record<string, unknown>, body: string }} doc
 * @returns {Entry|null} The entry, or null when `draft: true`.
 */
export const buildEntry = (kind, file, category, { data, body }) => {
  /**
   * Throws a validation error prefixed with the file path.
   * @param {string} message
   * @returns {never}
   */
  const fail = (/** @type {string} */ message) => {
    throw new Error(`${file}: ${message}`);
  };
  if (data.draft === true) return null;

  const slug = basename(file, '.md');
  if (!SLUG.test(slug)) fail(`file name must be a lowercase slug (a-z, 0-9, hyphens), got "${slug}"`);
  if (typeof data.title !== 'string' || !data.title.trim()) fail('missing "title"');
  const date = String(data.date ?? '');
  if (!ISO_DATE.test(date) || Number.isNaN(Date.parse(date))) fail('"date" must be a valid YYYY-MM-DD');
  const lang = data.lang ?? UI.lang;
  if (typeof lang !== 'string' || !NOTE_LANGS.includes(lang)) fail(`"lang" must be one of: ${NOTE_LANGS.join(', ')}`);
  const tags = data.tags ?? [];
  if (!Array.isArray(tags) || tags.some((tag) => typeof tag !== 'string')) fail('"tags" must be a list of strings');
  if (data.description !== undefined && typeof data.description !== 'string') fail('"description" must be a string');
  const url = data.url ?? null;
  if (kind === 'bookmark') {
    if (typeof url !== 'string' || !/^https?:\/\//.test(url)) fail('"url" must be an http(s) link');
  }

  return {
    kind,
    slug,
    category,
    path: kind === 'note' ? `/notes/${category}/${slug}/` : `/bookmarks/${slug}/`,
    dir: '',
    title: /** @type {string} */ (data.title).trim(),
    date,
    lang,
    tags: /** @type {string[]} */ (tags),
    description: typeof data.description === 'string' ? data.description.trim() : '',
    icon: typeof data.icon === 'string' && data.icon.trim() ? data.icon.trim() : null,
    url: typeof url === 'string' ? url : null,
    threads: data.threads !== false,
    body,
  };
};

/**
 * Lists `.md` files directly inside a directory, sorted by name (the category file is not a note).
 * @param {string} dir
 * @returns {string[]} Absolute paths; empty if the directory does not exist.
 */
const listMarkdown = (dir) => {
  try {
    return readdirSync(dir, { withFileTypes: true })
      .filter((item) => item.isFile() && item.name.endsWith('.md') && item.name !== CATEGORY_FILE)
      .map((item) => join(dir, item.name))
      .sort();
  } catch (error) {
    if (/** @type {NodeJS.ErrnoException} */ (error).code === 'ENOENT') return [];
    throw error;
  }
};

/**
 * Lists sub-directory names of a directory, sorted.
 * @param {string} dir
 * @returns {string[]} Names; empty if the directory does not exist.
 */
const listDirs = (dir) => {
  try {
    return readdirSync(dir, { withFileTypes: true })
      .filter((item) => item.isDirectory())
      .map((item) => item.name)
      .sort();
  } catch (error) {
    if (/** @type {NodeJS.ErrnoException} */ (error).code === 'ENOENT') return [];
    throw error;
  }
};

/**
 * Sorts entries newest first, ties broken by path for a stable order.
 * @param {Entry[]} entries
 * @returns {Entry[]} A new sorted array.
 */
const newestFirst = (entries) =>
  [...entries].sort((a, b) => b.date.localeCompare(a.date) || a.path.localeCompare(b.path));

/**
 * Reads `_index.md` of a category folder.
 * @param {string} dir - Absolute path of the category folder.
 * @param {string} path - Category path, e.g. `ham/gsm`.
 * @returns {CategoryMeta} Metadata (all fields empty when the file does not exist).
 */
const readCategoryMeta = (dir, path) => {
  const file = join(dir, CATEGORY_FILE);
  /** @type {CategoryMeta} */
  const meta = { path, title: null, icon: null, description: '', order: null, intro: '' };
  if (!existsSync(file)) return meta;
  const { data, body } = parseDocument(readFileSync(file, 'utf8'));
  for (const key of ['title', 'icon', 'description']) {
    if (data[key] !== undefined && typeof data[key] !== 'string') throw new Error(`${file}: "${key}" must be a string`);
  }
  if (data.order !== undefined && typeof data.order !== 'number') throw new Error(`${file}: "order" must be a number`);
  return {
    path,
    title: typeof data.title === 'string' && data.title.trim() ? data.title.trim() : null,
    icon: typeof data.icon === 'string' && data.icon.trim() ? data.icon.trim() : null,
    description: typeof data.description === 'string' ? data.description.trim() : '',
    order: typeof data.order === 'number' ? data.order : null,
    intro: body.trim(),
  };
};

/**
 * Loads all published (non-draft) notes and bookmarks, plus category metadata.
 * @param {string} contentDir - Absolute path of `content/`.
 * @returns {{ notes: Entry[], bookmarks: Entry[], categories: Record<string, CategoryMeta> }} Entries sorted newest first;
 *   `categories` has one item per folder under `notes/`, keyed by its path.
 */
export const loadContent = (contentDir) => {
  /** @type {Entry[]} */
  const notes = [];
  /** @type {Entry[]} */
  const bookmarks = [];
  /** @type {Record<string, CategoryMeta>} */
  const categories = {};

  /**
   * Collects the notes of one category folder and descends into its sub-folders.
   * @param {string} dir - Absolute path of the folder.
   * @param {string[]} segments - Category path segments.
   * @returns {void}
   */
  const walk = (dir, segments) => {
    const category = segments.join('/');
    categories[category] = readCategoryMeta(dir, category);
    for (const file of listMarkdown(dir)) {
      const entry = buildEntry('note', file, category, parseDocument(readFileSync(file, 'utf8')));
      if (entry) notes.push({ ...entry, dir });
    }
    walkChildren(dir, segments);
  };
  /**
   * Walks the sub-folders of a folder as categories.
   * @param {string} dir
   * @param {string[]} segments - Category path segments of `dir` (empty for `notes/`).
   * @returns {void}
   */
  const walkChildren = (dir, segments) => {
    for (const name of listDirs(dir)) {
      if (!SLUG.test(name)) throw new Error(`${join(dir, name)}: category must be a lowercase slug`);
      walk(join(dir, name), [...segments, name]);
    }
  };
  walkChildren(join(contentDir, 'notes'), []);
  for (const file of listMarkdown(join(contentDir, 'bookmarks'))) {
    const entry = buildEntry('bookmark', file, null, parseDocument(readFileSync(file, 'utf8')));
    if (entry) bookmarks.push({ ...entry, dir: join(contentDir, 'bookmarks') });
  }

  const paths = [...notes, ...bookmarks].map((entry) => entry.path);
  const duplicate = paths.find((path, index) => paths.indexOf(path) !== index);
  if (duplicate) throw new Error(`Duplicate content path: ${duplicate}`);

  return { notes: newestFirst(notes), bookmarks: newestFirst(bookmarks), categories };
};
