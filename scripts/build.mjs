#!/usr/bin/env node
// Static site build: copies `src/` into `dist/`, then renders `content/` (notes, bookmarks) to HTML.
//
// Usage: node scripts/build.mjs [--content <dir>] [--out <dir>]

import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContent } from './lib/content.mjs';
import { bookmarksPage, notePage, notesIndexPage } from './lib/pages.mjs';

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
 * Builds the site.
 * @param {{ contentDir: string, outDir: string, staticDir?: string }} options - `staticDir` is copied into `outDir` first.
 * @returns {{ notes: number, bookmarks: number }} How many entries were rendered.
 */
export const build = ({ contentDir, outDir, staticDir }) => {
  const { notes, bookmarks } = loadContent(contentDir);

  rmSync(outDir, { recursive: true, force: true });
  if (staticDir) cpSync(staticDir, outDir, { recursive: true });

  for (const note of notes) {
    writePage(outDir, note.path, notePage(note));
    // Images (and any other non-Markdown file) live next to the note.
    for (const item of readdirSync(note.dir, { withFileTypes: true })) {
      if (item.isFile() && !item.name.endsWith('.md')) {
        cpSync(join(note.dir, item.name), join(outDir, note.path, item.name));
      }
    }
  }
  writePage(outDir, '/notes/', notesIndexPage(notes));
  writePage(outDir, '/bookmarks/', bookmarksPage(bookmarks));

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
  console.log(`Built ${result.notes} notes and ${result.bookmarks} bookmarks`);
}
