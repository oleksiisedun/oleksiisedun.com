// Generates the deployed service worker: injects the precache list and a content-hashed cache name
// into the `src/sw.js` template, so a changed shell file always invalidates old caches.

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { iconUrls } from './icon-versions.mjs';

/** Directories (relative to the site root) whose files form the offline shell. */
const SHELL_DIRS = ['css', 'js', 'fonts', 'icons', 'commands'];
const SHELL_FILES = ['manifest.json'];

const CACHE_NAME_PATTERN = /const CACHE_NAME = '[^']*';/;
const CORE_ASSETS_PATTERN = /const CORE_ASSETS = \[[\s\S]*?\];/;

/**
 * Lists the files of a directory recursively as site paths.
 * @param {string} siteDir - Site root.
 * @param {string} dir - Directory relative to the site root.
 * @returns {string[]} Paths such as `/css/site.css` (empty if the directory does not exist).
 */
const walk = (siteDir, dir) => {
  /** @type {import('node:fs').Dirent[]} */
  let entries;
  try {
    entries = readdirSync(join(siteDir, dir), { withFileTypes: true });
  } catch (error) {
    if (/** @type {NodeJS.ErrnoException} */ (error).code === 'ENOENT') return [];
    throw error;
  }
  return entries.flatMap((entry) =>
    entry.isDirectory() ? walk(siteDir, `${dir}/${entry.name}`) : [`/${dir}/${entry.name}`],
  );
};

/**
 * Lists every file that should be precached for offline use: the home page plus the shell assets.
 * @param {string} siteDir - Built site root.
 * @returns {string[]} Sorted site paths, starting with `/`.
 */
export const listShellFiles = (siteDir) => [
  '/',
  ...[...SHELL_DIRS.flatMap((dir) => walk(siteDir, dir)), ...SHELL_FILES.map((file) => `/${file}`)].sort(),
];

/**
 * Derives a cache name from the contents of the precached files.
 * @param {string} siteDir - Built site root.
 * @param {string[]} files - Site paths from `listShellFiles` (`/` is hashed by name only).
 * @returns {string} A name like `shell-1a2b3c4d5e6f` that changes whenever any file changes.
 */
export const cacheNameFor = (siteDir, files) => {
  const hash = createHash('sha256');
  for (const file of files) {
    hash.update(file);
    if (file !== '/') hash.update(readFileSync(join(siteDir, file)));
  }
  return `shell-${hash.digest('hex').slice(0, 12)}`;
};

/**
 * Replaces the `CACHE_NAME` and `CORE_ASSETS` constants in the service worker source.
 * @param {string} source - Contents of the `sw.js` template.
 * @param {string} cacheName
 * @param {string[]} assets
 * @returns {string} The service worker source with the constants filled in.
 */
export const injectIntoServiceWorker = (source, cacheName, assets) => {
  if (!CACHE_NAME_PATTERN.test(source) || !CORE_ASSETS_PATTERN.test(source)) {
    throw new Error('sw.js must declare `const CACHE_NAME = ...;` and `const CORE_ASSETS = [...];`');
  }
  return source
    .replace(CACHE_NAME_PATTERN, `const CACHE_NAME = '${cacheName}';`)
    .replace(CORE_ASSETS_PATTERN, () => `const CORE_ASSETS = [\n${assets.map((a) => `  '${a}',`).join('\n')}\n];`);
};

/**
 * Rewrites `<siteDir>/sw.js` in place with the generated precache list and cache name.
 * @param {string} siteDir - Built site root containing the copied `sw.js` template.
 * @returns {{ cacheName: string, assets: string[] }} What was injected.
 */
export const writeServiceWorker = (siteDir) => {
  const files = listShellFiles(siteDir);
  const cacheName = cacheNameFor(siteDir, files);
  // Precache icons under the URLs the pages actually request.
  const icons = iconUrls(siteDir);
  const assets = files.map((path) => icons[path] ?? path);
  const file = join(siteDir, 'sw.js');
  writeFileSync(file, injectIntoServiceWorker(readFileSync(file, 'utf8'), cacheName, assets));
  return { cacheName, assets };
};
