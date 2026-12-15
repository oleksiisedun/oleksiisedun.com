// Publishes notes to Threads as a chain (first post + replies), recording every post id in the ledger
// right after it goes out so a failed run resumes where it stopped and never duplicates a post.

import { defaultSleep } from './threads-api.mjs';
import { isDone, ledgerKey } from './threads-ledger.mjs';
import { hashPosts, splitNote } from './threads-split.mjs';

export const DEFAULT_PUBLISH_DELAY_MS = 30_000;
export const DEFAULT_MAX_NOTES_PER_RUN = 3;

/**
 * @typedef {import('./content.mjs').Entry} Entry
 * @typedef {import('./threads-ledger.mjs').Ledger} Ledger
 * @typedef {import('./threads-api.mjs').ThreadsClient} ThreadsClient
 */

/**
 * Notes that should be on Threads but are not done yet: unfinished chains first, then new notes, oldest first.
 * @param {Entry[]} notes
 * @param {Ledger} ledger
 * @returns {Entry[]} Notes to work on.
 */
export const pendingNotes = (notes, ledger) => {
  const todo = notes.filter((note) => note.threads && !isDone(ledger[ledgerKey(note)]));
  /**
   * @param {Entry} a
   * @param {Entry} b
   * @returns {number} Oldest first.
   */
  const byDate = (a, b) => a.date.localeCompare(b.date) || a.path.localeCompare(b.path);
  /**
   * @param {Entry} note
   * @returns {number} 0 for notes with an unfinished chain, 1 for new ones.
   */
  const started = (note) => (ledger[ledgerKey(note)] ? 0 : 1);
  return todo.sort((a, b) => started(a) - started(b) || byDate(a, b));
};

/**
 * Publishes (or resumes) one note's chain.
 * @param {{ note: Entry, ledger: Ledger, client: ThreadsClient, save: () => void, sleep: (ms: number) => Promise<void>, delayMs: number, log: (line: string) => void }} options
 * @returns {Promise<void>}
 */
const publishNote = async ({ note, ledger, client, save, sleep, delayMs, log }) => {
  const key = ledgerKey(note);
  const posts = splitNote(note);
  const hash = hashPosts(posts);
  const entry = (ledger[key] ??= { total: posts.length, hash, posts: [] });
  if (entry.hash !== hash) {
    throw new Error(`${key} was edited while its Threads chain was half published; finish or reset it by hand`);
  }
  const published = /** @type {string[]} */ (entry.posts);

  for (let index = published.length; index < posts.length; index++) {
    const post = posts[index];
    const containerId = await client.createContainer({
      text: post.text,
      imageUrl: post.kind === 'image' ? post.imageUrl : undefined,
      replyToId: published[index - 1],
    });
    await sleep(delayMs);
    await client.waitUntilReady(containerId);
    published.push(await client.publish(containerId));
    save();
    log(`${key}: published post ${index + 1}/${posts.length}`);
  }
};

/**
 * Looks up the link to the first post for finished chains that do not have one yet.
 * @param {Ledger} ledger
 * @param {ThreadsClient} client
 * @param {() => void} save
 * @param {(line: string) => void} log
 * @returns {Promise<void>}
 */
const fillMissingLinks = async (ledger, client, save, log) => {
  for (const [key, entry] of Object.entries(ledger)) {
    if (entry.skipped || entry.url || !isDone(entry) || !entry.posts?.length) continue;
    try {
      const url = await client.permalink(entry.posts[0]);
      if (url) {
        entry.url = url;
        save();
      }
    } catch (error) {
      log(`${key}: could not get the post link (${/** @type {Error} */ (error).message})`);
    }
  }
};

/**
 * Publishes every pending note (up to `maxNotes`) and stores progress in the ledger.
 * @param {{ notes: Entry[], ledger: Ledger, client: ThreadsClient, save: () => void, maxNotes?: number, delayMs?: number, sleep?: (ms: number) => Promise<void>, log?: (line: string) => void }} options
 * @returns {Promise<string[]>} Keys of the notes that were published or resumed in this run.
 */
export const publishPending = async ({
  notes,
  ledger,
  client,
  save,
  maxNotes = DEFAULT_MAX_NOTES_PER_RUN,
  delayMs = DEFAULT_PUBLISH_DELAY_MS,
  sleep = defaultSleep,
  log = () => {},
}) => {
  const queue = pendingNotes(notes, ledger);
  if (queue.length > maxNotes) log(`${queue.length} notes are pending; publishing ${maxNotes} now, the rest next run`);
  /** @type {string[]} */
  const handled = [];
  for (const note of queue.slice(0, maxNotes)) {
    await publishNote({ note, ledger, client, save, sleep, delayMs, log });
    handled.push(ledgerKey(note));
  }
  await fillMissingLinks(ledger, client, save, log);
  return handled;
};

/**
 * Marks every publishable note without a ledger entry as skipped (use once when enabling publishing,
 * so existing notes are not posted).
 * @param {Entry[]} notes
 * @param {Ledger} ledger
 * @returns {string[]} Keys that were marked.
 */
export const baselineNotes = (notes, ledger) => {
  const marked = notes.filter((note) => note.threads && !ledger[ledgerKey(note)]);
  for (const note of marked) ledger[ledgerKey(note)] = { skipped: true };
  return marked.map(ledgerKey);
};
