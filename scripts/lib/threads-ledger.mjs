// The Threads ledger (`content/threads.json`): which notes were published, with the ids of their posts.
//
//   { "<category>/<slug>": { "total": 4, "hash": "…", "posts": ["id1", "id2"], "url": "https://www.threads.com/…" } }
//
// An entry with fewer `posts` than `total` is a half-published chain that must be resumed.
// `{ "skipped": true }` marks a note that existed before publishing was switched on (never published).

import { existsSync, readFileSync, writeFileSync } from 'node:fs';

/**
 * @typedef {{ skipped?: boolean, total?: number, hash?: string, posts?: string[], url?: string }} LedgerEntry
 * @typedef {Record<string, LedgerEntry>} Ledger
 */

/**
 * Key of a note in the ledger.
 * @param {{ category: string|null, slug: string }} note
 * @returns {string} `<category>/<slug>`.
 */
export const ledgerKey = (note) => `${note.category}/${note.slug}`;

/**
 * Reads the ledger file.
 * @param {string} file
 * @returns {Ledger} Empty when the file does not exist.
 */
export const readLedger = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {});

/**
 * Writes the ledger with sorted keys, so diffs stay small and stable.
 * @param {string} file
 * @param {Ledger} ledger
 * @returns {void}
 */
export const writeLedger = (file, ledger) => {
  const sorted = Object.fromEntries(Object.entries(ledger).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(file, `${JSON.stringify(sorted, null, 2)}\n`);
};

/**
 * Whether an entry needs no more work (fully published, or deliberately skipped).
 * @param {LedgerEntry|undefined} entry
 * @returns {boolean} True when done.
 */
export const isDone = (entry) => Boolean(entry && (entry.skipped || (entry.posts?.length ?? 0) >= (entry.total ?? 0)));
