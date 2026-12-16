// Page bodies for the home page, notes, categories, bookmarks and 404. Pure: entries in, HTML strings out.

import { renderPage } from './layout.mjs';
import { escapeHtml, renderMarkdown } from './render.mjs';
import { AUTHOR, CATEGORY_NAMES, UI, categoryName, plural } from './strings.mjs';

/**
 * @typedef {import('./content.mjs').Entry} Entry
 * @typedef {{ slug: string, name: string, notes: Entry[] }} Category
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
 * Groups notes by category: known categories first (in config order), then the rest alphabetically.
 * @param {Entry[]} notes - Already sorted newest first; the order is kept inside each group.
 * @returns {Category[]} Non-empty categories only.
 */
export const groupByCategory = (notes) => {
  /** @type {Map<string, Entry[]>} */
  const groups = new Map();
  for (const note of notes) {
    const slug = note.category ?? '';
    groups.set(slug, [...(groups.get(slug) ?? []), note]);
  }
  const known = Object.keys(CATEGORY_NAMES);
  /**
   * @param {string} slug
   * @returns {number} Position in the configured category order (unknown ones last).
   */
  const rank = (/** @type {string} */ slug) => (known.includes(slug) ? known.indexOf(slug) : known.length);
  return [...groups.keys()]
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
    .map((slug) => ({ slug, name: categoryName(slug), notes: groups.get(slug) ?? [] }));
};

/**
 * Renders a `<time>` element.
 * @param {string} date - ISO date.
 * @returns {string} HTML.
 */
const time = (date) => `<time datetime="${date}">${date}</time>`;

/**
 * Renders tags as a list of chips.
 * @param {string[]} tags
 * @returns {string} HTML ('' when there are no tags).
 */
const tagList = (tags) =>
  tags.length ? `<ul class="tags">${tags.map((tag) => `<li>${escapeHtml(tag)}</li>`).join('')}</ul>` : '';

/**
 * Renders a notes listing as a `<ul>` (date, title, description).
 * @param {Entry[]} notes
 * @returns {string} HTML (an empty-state paragraph when there are no notes).
 */
const noteList = (notes) =>
  notes.length
    ? `<ul class="note-list">\n${notes
        .map(
          (note) =>
            `<li><a href="${escapeHtml(note.path)}"><span class="note-list-title">${escapeHtml(note.title)}</span>${
              note.description ? `<span class="note-list-desc">${escapeHtml(note.description)}</span>` : ''
            }</a>${time(note.date)}</li>`,
        )
        .join('\n')}\n</ul>`
    : `<p class="empty">${UI.emptyList}</p>`;

/**
 * Renders one window button.
 * @param {string} action - Value of `data-window-action`.
 * @param {string} label - Accessible name.
 * @param {string} glyph - SVG shapes on an 18x18 canvas.
 * @returns {string} HTML.
 */
const windowControl = (action, label, glyph) =>
  `<button type="button" class="window-control" data-window-action="${action}" aria-label="${label}"><svg viewBox="0 0 18 18" aria-hidden="true">${glyph}</svg></button>`;

/** Linux Mint (Mint-Y) window buttons; they move nothing, the robot comments on clicks (`js/site.js`). */
const windowControls = `<span class="window-controls">${windowControl('minimize', UI.windowMinimize, '<path d="M5 12.5h8"/>')}${windowControl('maximize', UI.windowMaximize, '<path d="M5.5 5.5h7v7h-7z"/>')}${windowControl('close', UI.windowClose, '<circle cx="9" cy="9" r="9"/><path class="window-close" d="m6 6 6 6m0-6-6 6"/>')}</span>`;

/**
 * Renders a terminal-style window frame.
 * @param {string} title - Text in the title bar.
 * @param {string} content - Inner HTML.
 * @param {{ className?: string, controls?: boolean }} [options] - Extra classes; `controls` adds the window buttons.
 * @returns {string} HTML.
 */
const windowFrame = (title, content, { className = '', controls = false } = {}) =>
  `<div class="window ${className}"><div class="window-bar"><span class="window-title">${escapeHtml(title)}</span>${controls ? windowControls : ''}</div><div class="window-body">${content}</div></div>`;

/**
 * Renders the breadcrumb trail; the last item is the current page and not a link.
 * @param {{ label: string, href?: string }[]} items
 * @returns {string} HTML.
 */
const breadcrumbs = (items) =>
  `<nav class="breadcrumbs" aria-label="Breadcrumbs"><ol>${items
    .map((item) =>
      item.href
        ? `<li><a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a></li>`
        : `<li aria-current="page">${escapeHtml(item.label)}</li>`,
    )
    .join('')}</ol></nav>`;

/**
 * Renders the left-hand section tree: categories with their notes, current note highlighted.
 * @param {Category[]} categories
 * @param {string} currentPath - Site path of the page being rendered.
 * @returns {string} HTML.
 */
const sectionTree = (categories, currentPath) =>
  `<aside class="tree" aria-label="${UI.sections}"><ul>${categories
    .map(
      (category) =>
        `<li><a class="tree-category" href="/notes/${escapeHtml(category.slug)}/">${escapeHtml(category.name)}</a><ul>${category.notes
          .map(
            (note) =>
              `<li><a href="${escapeHtml(note.path)}"${note.path === currentPath ? ' aria-current="page"' : ''}>${escapeHtml(note.title)}</a></li>`,
          )
          .join('')}</ul></li>`,
    )
    .join('')}</ul></aside>`;

/**
 * Renders the home page: hero (avatar slot + terminal window), category cards, latest notes.
 * @param {Entry[]} notes - All notes, newest first.
 * @returns {string} Full HTML document.
 */
export const homePage = (notes) => {
  const cards = groupByCategory(notes)
    .map(
      (category) =>
        `<li><a class="card" href="/notes/${escapeHtml(category.slug)}/"><span class="card-title">${escapeHtml(category.name)}</span><span class="card-meta">${category.notes.length} ${plural(category.notes.length, UI.notesCount)}</span></a></li>`,
    )
    .join('');
  return renderPage({
    title: AUTHOR,
    path: '/',
    terminal: true,
    body: `<section class="hero">
<div class="hero-intro">
<div class="stackchan stackchan-hero" data-stackchan data-greet></div>
<h1>${AUTHOR}</h1>
<p>${UI.tagline}</p>
</div>
${windowFrame(UI.terminalTitle, terminalMarkup, { className: 'hero-terminal', controls: true })}
</section>
<section class="section">
<h2>${UI.categories}</h2>
<ul class="cards">${cards}</ul>
</section>
<section class="section">
<h2>${UI.latestNotes}</h2>
${noteList(notes.slice(0, LATEST_NOTES))}
<p><a href="/notes/">${UI.allNotes} →</a></p>
</section>`,
  });
};

/**
 * Renders the page for one note: section tree, breadcrumbs, text, table of contents, discussion link.
 * @param {Entry} note
 * @param {Entry[]} allNotes - Every note, for the section tree.
 * @param {string|null} threadsUrl - Link to the Threads discussion, if the note was published there.
 * @returns {string} Full HTML document.
 */
export const notePage = (note, allNotes, threadsUrl) => {
  const { html, toc } = renderMarkdown(note.body);
  const category = note.category ?? '';
  const tocHtml = toc.length
    ? `<aside class="toc-wrap"><details class="toc" open><summary>${UI.toc}</summary><ul>${toc
        .map(
          (item) =>
            `<li class="toc-l${item.level}"><a href="#${escapeHtml(item.id)}">${escapeHtml(item.text)}</a></li>`,
        )
        .join('')}</ul></details></aside>`
    : '';
  const discuss = threadsUrl
    ? `<p class="discuss"><a class="btn" href="${escapeHtml(threadsUrl)}" rel="noopener">${UI.discuss} →</a></p>`
    : '';
  return renderPage({
    title: note.title,
    description: note.description,
    path: note.path,
    type: 'article',
    section: 'notes',
    body: `<div class="note-layout">
${sectionTree(groupByCategory(allNotes), note.path)}
<article class="note" data-pagefind-body>
${breadcrumbs([
  { label: UI.home, href: '/' },
  { label: UI.notes, href: '/notes/' },
  { label: categoryName(category), href: `/notes/${category}/` },
  { label: note.title },
])}
<h1>${escapeHtml(note.title)}</h1>
<p class="meta">${time(note.date)}${tagList(note.tags)}</p>
<div class="prose">
${html}</div>
${discuss}
</article>
${tocHtml}
</div>`,
  });
};

/**
 * Renders the listing of all notes, grouped by category.
 * @param {Entry[]} notes
 * @returns {string} Full HTML document.
 */
export const notesIndexPage = (notes) =>
  renderPage({
    title: UI.notes,
    path: '/notes/',
    section: 'notes',
    body: `<div class="page">
${breadcrumbs([{ label: UI.home, href: '/' }, { label: UI.notes }])}
<h1>${UI.notes}</h1>
${
  notes.length
    ? groupByCategory(notes)
        .map(
          (category) =>
            `<section class="section"><h2><a href="/notes/${escapeHtml(category.slug)}/">${escapeHtml(category.name)}</a></h2>${noteList(category.notes)}</section>`,
        )
        .join('\n')
    : `<p class="empty">${UI.emptyList}</p>`
}
</div>`,
  });

/**
 * Renders the listing of notes in one category.
 * @param {Category} category
 * @returns {string} Full HTML document.
 */
export const categoryPage = (category) =>
  renderPage({
    title: category.name,
    path: `/notes/${category.slug}/`,
    section: 'notes',
    body: `<div class="page">
${breadcrumbs([{ label: UI.home, href: '/' }, { label: UI.notes, href: '/notes/' }, { label: category.name }])}
<h1>${escapeHtml(category.name)}</h1>
${noteList(category.notes)}
</div>`,
  });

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
            `<h2><a href="${escapeHtml(url)}" rel="noopener">${escapeHtml(bookmark.title)}</a></h2>
<p class="meta">${time(bookmark.date)}${tagList(bookmark.tags)}</p>
<div class="prose">${renderMarkdown(bookmark.body).html}</div>`,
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
    path: '/404.html',
    body: `<div class="page not-found">
<div class="stackchan stackchan-hero" data-stackchan data-mood="sad" data-mood-locked></div>
<h1>404</h1>
<p>${UI.notFoundText}</p>
<p><a class="btn" href="/">${UI.notFoundBack}</a></p>
</div>`,
  });
