// Reads Markdown content (notes and bookmarks) from `content/` and validates its frontmatter.

import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { CORE_SCHEMA, load } from 'js-yaml';

/** Manual split marker for the Threads splitter (stage 4); never rendered on the site. */
export const THREADS_BREAK = '<!-- threads-break -->';

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * @typedef {object} Entry
 * @property {'note'|'bookmark'} kind
 * @property {string} slug - File name without `.md`.
 * @property {string|null} category - Directory under `notes/` (null for bookmarks).
 * @property {string} path - Site path with leading and trailing slash.
 * @property {string} dir - Source directory (images live next to the note).
 * @property {string} title
 * @property {string} date - ISO `YYYY-MM-DD`.
 * @property {string[]} tags
 * @property {string} description
 * @property {string|null} url - Original link (bookmarks only).
 * @property {boolean} threads - False when the note must not be published to Threads.
 * @property {string} body - Raw Markdown without frontmatter.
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
    tags: /** @type {string[]} */ (tags),
    description: typeof data.description === 'string' ? data.description.trim() : '',
    url: typeof url === 'string' ? url : null,
    threads: data.threads !== false,
    body,
  };
};

/**
 * Lists `.md` files directly inside a directory, sorted by name.
 * @param {string} dir
 * @returns {string[]} Absolute paths; empty if the directory does not exist.
 */
const listMarkdown = (dir) => {
  try {
    return readdirSync(dir, { withFileTypes: true })
      .filter((item) => item.isFile() && item.name.endsWith('.md'))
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
 * Loads all published (non-draft) notes and bookmarks.
 * @param {string} contentDir - Absolute path of `content/`.
 * @returns {{ notes: Entry[], bookmarks: Entry[] }} Entries sorted newest first.
 */
export const loadContent = (contentDir) => {
  /** @type {Entry[]} */
  const notes = [];
  /** @type {Entry[]} */
  const bookmarks = [];

  const notesDir = join(contentDir, 'notes');
  for (const category of listDirs(notesDir)) {
    if (!SLUG.test(category)) throw new Error(`${join(notesDir, category)}: category must be a lowercase slug`);
    for (const file of listMarkdown(join(notesDir, category))) {
      const entry = buildEntry('note', file, category, parseDocument(readFileSync(file, 'utf8')));
      if (entry) notes.push({ ...entry, dir: join(notesDir, category) });
    }
  }
  for (const file of listMarkdown(join(contentDir, 'bookmarks'))) {
    const entry = buildEntry('bookmark', file, null, parseDocument(readFileSync(file, 'utf8')));
    if (entry) bookmarks.push({ ...entry, dir: join(contentDir, 'bookmarks') });
  }

  const paths = [...notes, ...bookmarks].map((entry) => entry.path);
  const duplicate = paths.find((path, index) => paths.indexOf(path) !== index);
  if (duplicate) throw new Error(`Duplicate content path: ${duplicate}`);

  return { notes: newestFirst(notes), bookmarks: newestFirst(bookmarks) };
};
