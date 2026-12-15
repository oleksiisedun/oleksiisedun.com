// Page bodies for notes, bookmarks and their listings. Pure: entries in, HTML strings out.

import { escapeHtml, renderMarkdown, renderPage } from './render.mjs';

/**
 * @typedef {import('./content.mjs').Entry} Entry
 */

/**
 * Renders a single `<li>` link for a listing.
 * @param {Entry} entry
 * @returns {string} HTML.
 */
const listItem = (entry) =>
  `<li><time datetime="${entry.date}">${entry.date}</time> <a href="${escapeHtml(entry.path)}">${escapeHtml(entry.title)}</a></li>`;

/**
 * Renders the page for one note.
 * @param {Entry} note
 * @returns {string} Full HTML document.
 */
export const notePage = (note) =>
  renderPage({
    title: note.title,
    description: note.description,
    path: note.path,
    type: 'article',
    body: `<article>
<h1>${escapeHtml(note.title)}</h1>
<p><time datetime="${note.date}">${note.date}</time> · ${escapeHtml(note.category ?? '')}</p>
${renderMarkdown(note.body)}</article>`,
  });

/**
 * Renders the notes listing, grouped newest first.
 * @param {Entry[]} notes
 * @returns {string} Full HTML document.
 */
export const notesIndexPage = (notes) =>
  renderPage({
    title: 'Нотатки',
    path: '/notes/',
    body: `<h1>Нотатки</h1>\n<ul>\n${notes.map(listItem).join('\n')}\n</ul>`,
  });

/**
 * Renders the bookmarks feed; each card shows the link and the author's comment.
 * @param {Entry[]} bookmarks
 * @returns {string} Full HTML document.
 */
export const bookmarksPage = (bookmarks) =>
  renderPage({
    title: 'Закладки',
    path: '/bookmarks/',
    body: `<h1>Закладки</h1>\n${bookmarks
      .map(
        (bookmark) => `<section>
<h2><a href="${escapeHtml(bookmark.url ?? '')}">${escapeHtml(bookmark.title)}</a></h2>
<p><time datetime="${bookmark.date}">${bookmark.date}</time></p>
${renderMarkdown(bookmark.body)}</section>`,
      )
      .join('\n')}`,
  });
