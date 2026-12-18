// Splits a note into a chain of Threads posts (500-character limit), numbered `2/7`, ending with the note link.

import { createHash } from 'node:crypto';
import { markdownToBlocks } from './threads-blocks.mjs';
import { SITE_URL, THREADS_TEXT, UI } from './strings.mjs';

export const POST_LIMIT = 500;
export const MAX_LINKS_PER_POST = 5;
/** Room kept free for the `\n\n99/99` numbering suffix. */
const NUMBERING_RESERVE = 8;
const LIMIT = POST_LIMIT - NUMBERING_RESERVE;

// Written as a string so the invisible joiners stay visible as escapes in the source.
const EMOJI_BYTES = new RegExp('\\p{Extended_Pictographic}|\\p{Emoji_Modifier}|\\u200D|\\uFE0F|\\u20E3', 'u');
const URL_PATTERN = /https?:\/\/[^\s)]+/g;

/**
 * @typedef {{ kind: 'text', text: string } | { kind: 'image', imageUrl: string, text: string }} Post
 * @typedef {{ text: string, before: string, heading?: boolean }} Unit
 */

/**
 * Length of a text the way Threads counts it: characters, except that emoji count as their UTF-8 bytes.
 * @param {string} text
 * @returns {number} The counted length.
 */
export const threadsLength = (text) => {
  let length = 0;
  for (const char of text) length += EMOJI_BYTES.test(char) ? Buffer.byteLength(char) : 1;
  return length;
};

/**
 * Number of distinct URLs in a text.
 * @param {string} text
 * @returns {number} Unique link count.
 */
const uniqueLinks = (text) => new Set(text.match(URL_PATTERN) ?? []).size;

/**
 * Whether a text is an acceptable post: within the length and unique-link limits.
 * @param {string} text
 * @param {number} [limit]
 * @returns {boolean} True if it fits.
 */
const fits = (text, limit = LIMIT) => threadsLength(text) <= limit && uniqueLinks(text) <= MAX_LINKS_PER_POST;

/**
 * Cuts text into pieces of at most `limit` counted characters, at code-point boundaries (last resort).
 * @param {string} text
 * @returns {string[]} Pieces.
 */
const hardCut = (text) => {
  /** @type {string[]} */
  const pieces = [];
  let piece = '';
  for (const char of text) {
    if (!fits(piece + char)) {
      pieces.push(piece);
      piece = '';
    }
    piece += char;
  }
  return piece ? [...pieces, piece] : pieces;
};

/**
 * Splits a long text into units: whole if it fits, else by sentences, then words, then characters.
 * @param {string} text
 * @param {string} firstBefore - Separator before the first unit.
 * @param {string} restBefore - Separator between the resulting units.
 * @param {boolean} [byWords] - Skip the sentence level.
 * @returns {Unit[]} Units that each fit in one post.
 */
const expand = (text, firstBefore, restBefore, byWords = false) => {
  if (fits(text)) return [{ text, before: firstBefore }];
  const parts = byWords ? text.split(/\s+/) : text.split(/(?<=[.!?…])\s+/);
  if (parts.length === 1)
    return hardCut(text).map((piece, index) => ({ text: piece, before: index ? '' : firstBefore }));
  return parts.flatMap((part, index) => expand(part, index ? restBefore : firstBefore, restBefore, true));
};

/**
 * Greedily packs units into posts. A heading is never left at the end of a post.
 * @param {Unit[]} units
 * @returns {string[]} Post texts.
 */
const pack = (units) => {
  /** @type {string[]} */
  const posts = [];
  /** @type {Unit[]} */
  let current = [];
  /**
   * @param {Unit[]} list
   * @returns {string} The units joined with their separators.
   */
  const join = (list) => list.map((unit, index) => (index ? unit.before + unit.text : unit.text)).join('');

  for (const unit of units) {
    if (!current.length || fits(join([...current, unit]))) {
      current.push(unit);
      continue;
    }
    const carry =
      current.length > 1 && current[current.length - 1].heading ? [/** @type {Unit} */ (current.pop())] : [];
    posts.push(join(current));
    if (carry.length && !fits(join([...carry, unit]))) {
      posts.push(join(carry));
      carry.length = 0;
    }
    current = [...carry, unit];
  }
  if (current.length) posts.push(join(current));
  return posts;
};

/**
 * Appends the note link to the last text post, or adds a final post with it.
 * @param {Post[]} posts
 * @param {string} url
 * @param {string} lang - Note language (selects the wording of the link post).
 * @returns {Post[]} Posts ending with the link.
 */
const withLink = (posts, url, lang) => {
  const last = posts[posts.length - 1];
  if (last?.kind === 'text' && fits(`${last.text}\n\n${url}`)) {
    return [...posts.slice(0, -1), { kind: 'text', text: `${last.text}\n\n${url}` }];
  }
  return [...posts, { kind: 'text', text: `${(THREADS_TEXT[lang] ?? THREADS_TEXT[UI.lang]).readMore} ${url}` }];
};

/**
 * Splits a note into Threads posts.
 * @param {{ title: string, body: string, path: string, lang?: string }} note
 * @returns {Post[]} The chain: first post is the head, the rest are replies; the last one holds the note link.
 */
export const splitNote = (note) => {
  /** @type {Post[]} */
  const posts = [];
  markdownToBlocks(note.body, note.path, note.lang).forEach((blocks, segmentIndex) => {
    /** @type {Unit[]} */
    let units = segmentIndex === 0 ? [{ text: note.title, before: '', heading: true }] : [];
    /**
     * Packs the units collected so far into text posts.
     * @returns {void}
     */
    const flush = () => {
      for (const text of pack(units)) posts.push({ kind: 'text', text });
      units = [];
    };
    for (const block of blocks) {
      if (block.type === 'image') {
        flush();
        posts.push({ kind: 'image', imageUrl: block.src, text: hardCut(block.alt)[0] ?? '' });
      } else if (block.type === 'list') {
        block.items.forEach((item, index) => units.push(...expand(item, index ? '\n' : '\n\n', ' ')));
      } else {
        const unit = expand(block.text, '\n\n', ' ');
        if (block.type === 'heading') unit[0].heading = true;
        units.push(...unit);
      }
    }
    flush();
  });

  const chain = withLink(posts, `${SITE_URL}${note.path}`, note.lang ?? UI.lang);
  if (chain.length === 1) return chain;
  return chain.map((post, index) => ({
    ...post,
    text: `${post.text ? `${post.text}\n\n` : ''}${index + 1}/${chain.length}`,
  }));
};

/**
 * Stable fingerprint of a post chain, used to detect that a half-published note was edited.
 * @param {Post[]} posts
 * @returns {string} Short hex hash.
 */
export const hashPosts = (posts) => createHash('sha256').update(JSON.stringify(posts)).digest('hex').slice(0, 16);
