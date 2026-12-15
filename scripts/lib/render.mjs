// Markdown → HTML rendering: heading ids with a table of contents, build-time code highlighting.

import hljs from 'highlight.js/lib/common';
import MarkdownIt from 'markdown-it';
import { THREADS_BREAK } from './content.mjs';

/**
 * @typedef {object} TocItem
 * @property {2|3} level
 * @property {string} id
 * @property {string} text
 */

/**
 * Escapes text for use in HTML content and double-quoted attributes.
 * @param {string} text
 * @returns {string} Escaped text.
 */
export const escapeHtml = (text) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/**
 * Turns heading text into a URL fragment, keeping Cyrillic letters.
 * @param {string} text
 * @returns {string} Lowercase hyphenated slug ("section" if nothing is left).
 */
export const slugify = (text) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '') || 'section';

/**
 * Highlights a fenced code block at build time; returns '' to fall back to plain escaping.
 * @param {string} code
 * @param {string} lang
 * @returns {string} A `<pre>` element, or '' for unknown languages.
 */
const highlight = (code, lang) => {
  if (!lang || !hljs.getLanguage(lang)) return '';
  const { value } = hljs.highlight(code, { language: lang, ignoreIllegals: true });
  return `<pre><code class="hljs language-${escapeHtml(lang)}">${value}</code></pre>`;
};

const md = new MarkdownIt({ html: false, linkify: true, typographer: false, highlight });

// Gives every heading a unique id and collects h2/h3 for the table of contents.
md.core.ruler.push('heading_ids', (state) => {
  /** @type {Map<string, number>} */
  const used = new Map();
  /** @type {TocItem[]} */
  const toc = [];
  state.tokens.forEach((token, index) => {
    if (token.type !== 'heading_open') return;
    const text = state.tokens[index + 1].children?.map((child) => child.content).join('') ?? '';
    const base = slugify(text);
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    const id = seen ? `${base}-${seen + 1}` : base;
    token.attrSet('id', id);
    const level = Number(token.tag.slice(1));
    if (level === 2 || level === 3) toc.push({ level, id, text });
  });
  state.env.toc = toc;
});

/**
 * Renders Markdown to HTML. Raw HTML in the source is escaped; the Threads break marker is dropped.
 * @param {string} body
 * @returns {{ html: string, toc: TocItem[] }} HTML fragment and the h2/h3 outline.
 */
export const renderMarkdown = (body) => {
  /** @type {{ toc?: TocItem[] }} */
  const env = {};
  const html = md.render(body.replaceAll(THREADS_BREAK, ''), env);
  return { html, toc: env.toc ?? [] };
};
