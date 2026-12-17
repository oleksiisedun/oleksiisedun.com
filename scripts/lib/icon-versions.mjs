// Cache busting for icons: browsers keep favicons and touch icons in caches of their own, so every
// link to one carries a hash of the file's contents.

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Maps every icon of the built site to its versioned URL.
 * @param {string} siteDir - Built site root.
 * @returns {Record<string, string>} E.g. `{ '/icons/icon.svg': '/icons/icon.svg?v=1a2b3c4d' }`.
 */
export const iconUrls = (siteDir) => {
  const dir = join(siteDir, 'icons');
  if (!existsSync(dir)) return {};
  return Object.fromEntries(
    readdirSync(dir).map((file) => {
      const hash = createHash('sha256')
        .update(readFileSync(join(dir, file)))
        .digest('hex');
      return [`/icons/${file}`, `/icons/${file}?v=${hash.slice(0, 8)}`];
    }),
  );
};

/**
 * Replaces quoted icon paths (HTML attributes, JSON strings) with their versioned URLs.
 * @param {string} text - HTML or JSON.
 * @param {Record<string, string>} urls - From `iconUrls`.
 * @returns {string} The text with versioned icon links.
 */
export const versionIconLinks = (text, urls) =>
  Object.entries(urls).reduce((result, [path, url]) => result.replaceAll(`"${path}"`, `"${url}"`), text);
