// Turns a note's Markdown into plain-text blocks for Threads: markup stripped, lists kept as text,
// code and tables replaced by a pointer to the site, images pulled out as their own blocks.

import MarkdownIt from 'markdown-it';
import { THREADS_BREAK } from './content.mjs';
import { SITE_URL, THREADS_TEXT, UI } from './strings.mjs';

const md = new MarkdownIt({ html: false });

/**
 * @typedef {{ type: 'heading'|'paragraph'|'placeholder', text: string }
 *   | { type: 'list', items: string[] }
 *   | { type: 'image', src: string, alt: string }} Block
 */

/**
 * Resolves a link or image URL against the note's page. Returns null for anything that is not http(s).
 * @param {string} href
 * @param {string} notePath - Site path of the note, e.g. `/notes/ai/slug/`.
 * @returns {string|null} Absolute URL, or null (anchors, mailto:, other schemes).
 */
export const resolveUrl = (href, notePath) => {
  if (href.startsWith('#')) return null;
  try {
    const url = new URL(href, `${SITE_URL}${notePath}`);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
};

/**
 * Whether a URL points to a file lying next to the note (served under the note's own page).
 * @param {string} url - Absolute URL.
 * @param {string} notePath
 * @returns {boolean} True for a note's attached file.
 */
const isNoteFile = (url, notePath) => {
  const page = `${SITE_URL}${notePath}`;
  return url !== page && url.startsWith(page) && !url.startsWith(`${page}#`);
};

/**
 * Flattens inline tokens to text. Links become `text (url)`, except links to the note's attached files,
 * which keep only their label (the post chain ends with the note link). Images are collected separately.
 * @param {import('markdown-it').Token[]} children
 * @param {string} notePath
 * @returns {{ text: string, images: { src: string, alt: string }[] }} Text and the images found.
 */
const inlineToText = (children, notePath) => {
  let text = '';
  /** @type {{ src: string, alt: string }[]} */
  const images = [];
  /** @type {(string|null)[]} */
  const hrefs = [];
  /** @type {number[]} */
  const linkStarts = [];
  for (const token of children) {
    if (token.type === 'text' || token.type === 'code_inline') text += token.content;
    else if (token.type === 'softbreak') text += ' ';
    else if (token.type === 'hardbreak') text += '\n';
    else if (token.type === 'link_open') {
      hrefs.push(resolveUrl(token.attrGet('href') ?? '', notePath));
      linkStarts.push(text.length);
    } else if (token.type === 'link_close') {
      const href = hrefs.pop();
      const label = text.slice(linkStarts.pop() ?? 0);
      if (href && label !== href && !isNoteFile(href, notePath)) text += ` (${href})`;
    } else if (token.type === 'image') {
      const src = resolveUrl(token.attrGet('src') ?? '', notePath);
      if (src) images.push({ src, alt: token.content });
    }
  }
  return { text: text.trim(), images };
};

/**
 * Converts Markdown into Threads blocks, split into segments at `<!-- threads-break -->` markers.
 * @param {string} body - Raw note Markdown (without frontmatter).
 * @param {string} notePath - Site path of the note, for resolving relative links and images.
 * @param {string} [lang] - Note language (selects the placeholder wording).
 * @returns {Block[][]} One array of blocks per manual segment (always at least one).
 */
export const markdownToBlocks = (body, notePath, lang = UI.lang) => {
  const labels = THREADS_TEXT[lang] ?? THREADS_TEXT[UI.lang];
  return body.split(THREADS_BREAK).map((segment) => {
    const tokens = md.parse(segment, {});
    /** @type {Block[]} */
    const blocks = [];
    /** @type {{ ordered: boolean, count: number, started: boolean }[]} */
    const lists = [];
    /** @type {string[]} */
    let items = [];
    let quoteDepth = 0;

    for (let index = 0; index < tokens.length; index++) {
      const token = tokens[index];
      switch (token.type) {
        case 'heading_open': {
          const { text } = inlineToText(tokens[index + 1].children ?? [], notePath);
          if (text) blocks.push({ type: 'heading', text });
          break;
        }
        case 'paragraph_open': {
          const { text, images } = inlineToText(tokens[index + 1].children ?? [], notePath);
          const list = lists[lists.length - 1];
          if (list) {
            // List item text is emitted as soon as it is seen, so nested items keep their order.
            const indent = '  '.repeat(lists.length - 1);
            const marker = list.started ? ' ' : list.ordered ? `${list.count}.` : '•';
            if (text) items.push(`${indent}${marker} ${text}`);
            list.started = true;
          } else {
            if (text) blocks.push({ type: 'paragraph', text: quoteDepth ? `> ${text}` : text });
            for (const image of images) blocks.push({ type: 'image', ...image });
          }
          break;
        }
        case 'fence':
        case 'code_block':
          blocks.push({ type: 'placeholder', text: labels.code });
          break;
        case 'table_open':
          while (tokens[index].type !== 'table_close') index++;
          blocks.push({ type: 'placeholder', text: labels.table });
          break;
        case 'blockquote_open':
          quoteDepth++;
          break;
        case 'blockquote_close':
          quoteDepth--;
          break;
        case 'bullet_list_open':
        case 'ordered_list_open':
          lists.push({ ordered: token.type === 'ordered_list_open', count: 0, started: false });
          break;
        case 'list_item_open': {
          const list = lists[lists.length - 1];
          list.count++;
          list.started = false;
          break;
        }
        case 'bullet_list_close':
        case 'ordered_list_close':
          lists.pop();
          if (lists.length === 0 && items.length) {
            blocks.push({ type: 'list', items });
            items = [];
          }
          break;
        default:
      }
    }
    return blocks;
  });
};
