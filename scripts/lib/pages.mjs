// Page bodies for the home page, notes, categories, bookmarks and 404. Pure: entries in, HTML strings out.

import { categoryHref, categoryTrail, flattenTree, neighbours } from './categories.mjs';
import {
  breadcrumbs,
  cardGrid,
  langAttr,
  noteList,
  pager,
  sectionTree,
  tagList,
  time,
  windowFrame,
} from './fragments.mjs';
import { renderIcon } from './emblems.mjs';
import { renderPage } from './layout.mjs';
import { escapeHtml, renderMarkdown } from './render.mjs';
import { UI } from './strings.mjs';

/**
 * @typedef {import('./content.mjs').Entry} Entry
 * @typedef {import('./categories.mjs').CategoryNode} CategoryNode
 */

const LATEST_NOTES = 5;

/** Markup the browser `Terminal` class binds to (ids are looked up by `src/js/terminal.js`). */
const terminalMarkup = `<div id="terminal">
<div id="output"><div class="output-line">${UI.terminalHint}</div></div>
<div class="command-line">
<span class="prompt"></span>
<div class="input-container">
<span id="typer"></span><span class="cursor">&nbsp;</span>
<input type="text" id="hidden-input" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${UI.terminalInput}">
</div>
</div>
</div>`;

/**
 * Breadcrumb items from the home page down to a category.
 * @param {CategoryNode[]} tree
 * @param {string} categoryPath
 * @param {boolean} linkLast - Whether the last category is a link (true on note pages).
 * @returns {{ label: string, href?: string }[]} Items for `breadcrumbs`.
 */
const notesTrail = (tree, categoryPath, linkLast) => {
  const trail = categoryTrail(tree, categoryPath);
  return [
    { label: UI.home, href: '/' },
    { label: UI.notes, href: '/notes/' },
    ...trail.map((node, index) =>
      index === trail.length - 1 && !linkLast
        ? { label: node.title }
        : { label: node.title, href: categoryHref(node.path) },
    ),
  ];
};

/**
 * Browser tab path of a page under the notes section.
 * @param {{ label: string }[]} items - Breadcrumb items starting with the home page.
 * @param {string} [last] - Extra final segment (the note title).
 * @returns {string[]} Segments after `~/`: Нотатки, categories…, last.
 */
const tabTrail = (items, last) => [...items.slice(1).map((item) => item.label), ...(last ? [last] : [])];

/**
 * Wraps the content of a notes-section page next to the section tree.
 * @param {CategoryNode[]} tree
 * @param {string} currentPath - Site path of the page being rendered.
 * @param {string} content - Inner HTML of the content column.
 * @returns {string} HTML.
 */
const docsLayout = (tree, currentPath, content) =>
  `<div class="docs-layout">
${sectionTree(tree, currentPath)}
<div class="docs-content">
${content}
</div>
</div>`;

/**
 * Renders the home page: hero (avatar slot + terminal window), category cards, latest notes.
 * @param {CategoryNode[]} tree
 * @param {Entry[]} notes - All notes, newest first.
 * @returns {string} Full HTML document.
 */
export const homePage = (tree, notes) =>
  renderPage({
    title: UI.tagline,
    path: '/',
    terminal: true,
    body: `<section class="hero">
<div class="hero-intro">
<div class="al al-hero" data-al data-greet></div>
<h1>${UI.tagline}</h1>
</div>
${windowFrame(UI.terminalTitle, terminalMarkup, { className: 'hero-terminal', controls: true })}
</section>
<section class="section">
<h2>${UI.categories}</h2>
${cardGrid(tree, [])}
</section>
<section class="section">
<div class="section-head"><h2>${UI.latestNotes}</h2><a href="/notes/">${UI.allNotes} →</a></div>
${noteList(notes.slice(0, LATEST_NOTES))}
</section>`,
  });

/**
 * Renders the page for one note: section tree, breadcrumbs, text, table of contents, pager, discussion link.
 * @param {Entry} note
 * @param {CategoryNode[]} tree - The whole category tree, for the section tree and the pager.
 * @param {string|null} threadsUrl - Link to the Threads discussion, if the note was published there.
 * @returns {string} Full HTML document.
 */
export const notePage = (note, tree, threadsUrl) => {
  const { html, toc } = renderMarkdown(note.body);
  const tocHtml = toc.length
    ? `<aside class="toc-wrap"><details class="toc" open><summary>${UI.toc}</summary><ul>${toc
        .map(
          (item) =>
            `<li class="toc-l${item.level}"><a href="#${escapeHtml(item.id)}">${escapeHtml(item.text)}</a></li>`,
        )
        .join('')}</ul></details></aside>`
    : '';
  const discuss = threadsUrl
    ? `<p class="discuss"><a class="btn" href="${escapeHtml(threadsUrl)}" target="_blank" rel="noopener noreferrer">${UI.discuss} →</a></p>`
    : '';
  return renderPage({
    title: note.title,
    trail: tabTrail(notesTrail(tree, note.category ?? '', true), note.title),
    description: note.description,
    path: note.path,
    type: 'article',
    section: 'notes',
    docs: true,
    body: docsLayout(
      tree,
      note.path,
      `<div class="note-body">
<article class="note" data-pagefind-body${langAttr(note.lang)}>
${breadcrumbs([...notesTrail(tree, note.category ?? '', true), { label: note.title }])}
<h1>${escapeHtml(note.title)}</h1>
<p class="meta">${time(note.date)}${tagList(note.tags)}</p>
<div class="prose">
${html}</div>
${discuss}
${pager(neighbours(flattenTree(tree), note.path))}
</article>
${tocHtml}
</div>`,
    ),
  });
};

/**
 * Renders the notes overview: root category cards and the list of all notes.
 * @param {CategoryNode[]} tree
 * @param {Entry[]} notes - All notes, newest first.
 * @returns {string} Full HTML document.
 */
export const notesIndexPage = (tree, notes) =>
  renderPage({
    title: UI.notes,
    path: '/notes/',
    section: 'notes',
    docs: true,
    body: docsLayout(
      tree,
      '/notes/',
      `<div class="docs-page">
${breadcrumbs([{ label: UI.home, href: '/' }, { label: UI.notes }])}
<h1>${UI.notes}</h1>
${cardGrid(tree, [])}
<section class="section">
<h2>${UI.allNotes}</h2>
${noteList(notes)}
</section>
</div>`,
    ),
  });

/**
 * Renders one category: its description and intro, sub-category cards, note cards, pager.
 * @param {CategoryNode} category
 * @param {CategoryNode[]} tree - The whole category tree.
 * @returns {string} Full HTML document.
 */
export const categoryPage = (category, tree) => {
  const path = categoryHref(category.path);
  const intro = category.intro ? `<div class="prose">${renderMarkdown(category.intro).html}</div>` : '';
  return renderPage({
    title: category.title,
    trail: tabTrail(notesTrail(tree, category.path, false)),
    description: category.description,
    path,
    section: 'notes',
    docs: true,
    body: docsLayout(
      tree,
      path,
      `<div class="docs-page">
${breadcrumbs(notesTrail(tree, category.path, false))}
<h1><span aria-hidden="true">${renderIcon(category.icon)}</span> ${escapeHtml(category.title)}</h1>
${category.description ? `<p class="lead">${escapeHtml(category.description)}</p>` : ''}
${intro}
${cardGrid(category.children, category.notes, { wide: true })}
${pager(neighbours(flattenTree(tree), path))}
</div>`,
    ),
  });
};

/**
 * Renders the bookmarks feed: one terminal-window card per bookmark with the author's comment.
 * @param {Entry[]} bookmarks
 * @returns {string} Full HTML document.
 */
export const bookmarksPage = (bookmarks) =>
  renderPage({
    title: UI.bookmarks,
    path: '/bookmarks/',
    section: 'bookmarks',
    body: `<div class="page" data-pagefind-body>
${breadcrumbs([{ label: UI.home, href: '/' }, { label: UI.bookmarks }])}
<h1>${UI.bookmarks}</h1>
<div class="feed">
${
  bookmarks.length
    ? bookmarks
        .map((bookmark) => {
          const url = bookmark.url ?? '';
          return windowFrame(
            new URL(url).hostname,
            `<h2${langAttr(bookmark.lang)}><a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(bookmark.title)}</a></h2>
<p class="meta">${time(bookmark.date)}${tagList(bookmark.tags)}</p>
<div class="prose"${langAttr(bookmark.lang)}>${renderMarkdown(bookmark.body).html}</div>`,
            { className: 'card-window' },
          );
        })
        .join('\n')
    : `<p class="empty">${UI.emptyList}</p>`
}
</div>
</div>`,
  });

/**
 * Renders the 404 page.
 * @returns {string} Full HTML document.
 */
export const notFoundPage = () =>
  renderPage({
    title: UI.notFoundTitle,
    trail: ['404'],
    path: '/404.html',
    body: `<div class="page not-found">
<div class="al al-hero" data-al data-mood="sad" data-mood-locked></div>
<h1>404</h1>
<p>${UI.notFoundText}</p>
<p><a class="btn" href="/">${UI.notFoundBack}</a></p>
</div>`,
  });
