#!/usr/bin/env node
// Static site build: copies `src/` into `dist/`, renders `content/` (notes, bookmarks) to HTML and,
// from the CLI, indexes the result for search with Pagefind.
//
// Usage: node scripts/build.mjs [--content <dir>] [--out <dir>]

import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContent } from './lib/content.mjs';
import { writeServiceWorker } from './lib/service-worker.mjs';
import {
  bookmarksPage,
  categoryPage,
  groupByCategory,
  homePage,
  notePage,
  notFoundPage,
  notesIndexPage,
} from './lib/pages.mjs';
import { categoryName } from './lib/strings.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/**
 * Writes a file under the output directory, creating parent directories.
 * @param {string} outDir
 * @param {string} sitePath - Site path ending in `/`, written as `<path>/index.html`.
 * @param {string} html
 * @returns {void}
 */
const writePage = (outDir, sitePath, html) => {
  const file = join(outDir, sitePath, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
};

/**
 * Reads the Threads ledger (`content/threads.json`, written by the publisher in stage 4):
 * `{ "<category>/<slug>": { "url": "https://www.threads.com/..." } }`.
 * @param {string} contentDir
 * @returns {Record<string, { url?: string }>} Empty when the ledger does not exist yet.
 */
const readThreadsLedger = (contentDir) => {
  const file = join(contentDir, 'threads.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
};

/**
 * Builds the site.
 * @param {{ contentDir: string, outDir: string, staticDir?: string }} options - `staticDir` is copied into `outDir` first.
 * @returns {{ notes: number, bookmarks: number }} How many entries were rendered.
 */
export const build = ({ contentDir, outDir, staticDir }) => {
  const { notes, bookmarks } = loadContent(contentDir);
  const ledger = readThreadsLedger(contentDir);

  rmSync(outDir, { recursive: true, force: true });
  if (staticDir) cpSync(staticDir, outDir, { recursive: true });

  for (const note of notes) {
    writePage(outDir, note.path, notePage(note, notes, ledger[`${note.category}/${note.slug}`]?.url ?? null));
    // Images (and any other non-Markdown file) live next to the note.
    for (const item of readdirSync(note.dir, { withFileTypes: true })) {
      if (item.isFile() && !item.name.endsWith('.md')) {
        cpSync(join(note.dir, item.name), join(outDir, note.path, item.name));
      }
    }
  }
  writePage(outDir, '/', homePage(notes));
  writePage(outDir, '/notes/', notesIndexPage(notes));
  for (const category of groupByCategory(notes)) writePage(outDir, `/notes/${category.slug}/`, categoryPage(category));
  writePage(outDir, '/bookmarks/', bookmarksPage(bookmarks));
  writeFileSync(join(outDir, '404.html'), notFoundPage());
  // Read by the terminal's `notes` command.
  const summaries = notes.map(({ title, path, date, category }) => ({
    title,
    path,
    date,
    categoryName: categoryName(category ?? ''),
  }));
  writeFileSync(join(outDir, 'notes.json'), JSON.stringify({ notes: summaries }));
  if (staticDir) writeServiceWorker(outDir);

  return { notes: notes.length, bookmarks: bookmarks.length };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  /**
   * Reads the value following a CLI flag.
   * @param {string} flag
   * @param {string} fallback
   * @returns {string} The flag's value or the fallback.
   */
  const option = (flag, fallback) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : fallback) ?? fallback;
  const result = build({
    contentDir: option('--content', join(ROOT, 'content')),
    outDir: option('--out', join(ROOT, 'dist')),
    staticDir: join(ROOT, 'src'),
  });
  execFileSync(join(ROOT, 'node_modules/.bin/pagefind'), ['--site', option('--out', join(ROOT, 'dist'))], {
    stdio: 'inherit',
  });
  console.log(`Built ${result.notes} notes and ${result.bookmarks} bookmarks`);
}
