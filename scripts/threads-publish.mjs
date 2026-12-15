#!/usr/bin/env node
// Publishes new notes to Threads (run by .github/workflows/threads.yml after each deploy).
//
// Usage: node scripts/threads-publish.mjs [--content <dir>] [--baseline]
//   THREADS_ACCESS_TOKEN, THREADS_USER_ID   required for publishing
//   THREADS_MAX_NOTES                       notes per run (default 3)
//   --baseline   mark all existing notes as already handled, publish nothing (no network)

import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContent } from './lib/content.mjs';
import { createThreadsClient } from './lib/threads-api.mjs';
import { readLedger, writeLedger } from './lib/threads-ledger.mjs';
import { DEFAULT_MAX_NOTES_PER_RUN, baselineNotes, publishPending } from './lib/threads-publish.mjs';

const args = process.argv.slice(2);
const contentIndex = args.indexOf('--content');
const contentDir =
  contentIndex === -1 ? join(fileURLToPath(new URL('..', import.meta.url)), 'content') : args[contentIndex + 1];
const ledgerFile = join(contentDir, 'threads.json');

const { notes } = loadContent(contentDir);
const ledger = readLedger(ledgerFile);
/**
 * Persists the ledger; called after every published post.
 * @returns {void}
 */
const save = () => writeLedger(ledgerFile, ledger);

if (args.includes('--baseline')) {
  const marked = baselineNotes(notes, ledger);
  save();
  console.log(`Marked ${marked.length} existing note(s) as handled`);
  process.exit(0);
}

const { THREADS_ACCESS_TOKEN: token, THREADS_USER_ID: userId } = process.env;
if (!token || !userId) {
  console.error('THREADS_ACCESS_TOKEN and THREADS_USER_ID must be set');
  process.exit(1);
}

try {
  const handled = await publishPending({
    notes,
    ledger,
    client: createThreadsClient({ token, userId }),
    save,
    maxNotes: Number(process.env.THREADS_MAX_NOTES) || DEFAULT_MAX_NOTES_PER_RUN,
    log: console.log,
  });
  console.log(handled.length ? `Done: ${handled.join(', ')}` : 'Nothing to publish');
} catch (error) {
  console.error(/** @type {Error} */ (error).message);
  process.exitCode = 1;
}
