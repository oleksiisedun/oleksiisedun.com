// HTML fragments shared by several pages: breadcrumbs, tags, listings, cards, section tree, pager, window frame. Pure.

import { categoryHref } from './categories.mjs';
import { renderIcon } from './emblems.mjs';
import { ICONS } from './layout.mjs';
import { escapeHtml } from './render.mjs';
import { DEFAULT_NOTE_ICON, UI, plural } from './strings.mjs';

/**
 * @typedef {import('./content.mjs').Entry} Entry
 * @typedef {import('./categories.mjs').CategoryNode} CategoryNode
 * @typedef {import('./categories.mjs').PageLink} PageLink
 */

/**
 * Marks text written in another language than the interface, for screen readers and hyphenation.
 * @param {string} lang - Language of the text.
 * @returns {string} A ` lang="…"` attribute, or '' when it matches the site language.
 */
export const langAttr = (lang) => (lang === UI.lang ? '' : ` lang="${escapeHtml(lang)}"`);

/**
 * Renders a `<time>` element.
 * @param {string} date - ISO date.
 * @returns {string} HTML.
 */
export const time = (date) => `<time datetime="${date}">${date}</time>`;

/**
 * Renders tags as a list of chips.
 * @param {string[]} tags
 * @returns {string} HTML ('' when there are no tags).
 */
export const tagList = (tags) =>
  tags.length ? `<ul class="tags">${tags.map((tag) => `<li>${escapeHtml(tag)}</li>`).join('')}</ul>` : '';

/**
 * Renders a notes listing as rows: date, title, tags.
 * @param {Entry[]} notes
 * @returns {string} HTML (an empty-state paragraph when there are no notes).
 */
export const noteList = (notes) =>
  notes.length
    ? `<ul class="note-list">\n${notes
        .map(
          (note) =>
            `<li>${time(note.date)}<a href="${escapeHtml(note.path)}"${langAttr(note.lang)}>${escapeHtml(note.title)}</a>${tagList(note.tags)}</li>`,
        )
        .join('\n')}\n</ul>`
    : `<p class="empty">${UI.emptyList}</p>`;

/**
 * Renders one card: icon, title and a short text.
 * @param {{ href: string, icon: string, title: string, text: string }} card
 * @returns {string} HTML `<li>`.
 */
const card = ({ href, icon, title, text }) =>
  `<li><a class="card" href="${escapeHtml(href)}"><span class="card-icon" aria-hidden="true">${renderIcon(icon)}</span><span class="card-title">${escapeHtml(title)}</span>${
    text ? `<span class="card-meta">${escapeHtml(text)}</span>` : ''
  }</a></li>`;

/**
 * Renders the cards of a category page: sub-categories first (description, or the note count when there is none),
 * then notes, in one grid.
 * @param {CategoryNode[]} categories
 * @param {Entry[]} notes
 * @param {{ wide?: boolean }} [options] - `wide` makes the cards wider (category pages).
 * @returns {string} HTML ('' when there are no cards).
 */
export const cardGrid = (categories, notes, { wide = false } = {}) => {
  const cards = [
    ...categories.map((category) =>
      card({
        href: categoryHref(category.path),
        icon: category.icon,
        title: category.title,
        text: category.description || `${category.total} ${plural(category.total, UI.notesCount)}`,
      }),
    ),
    ...notes.map((note) =>
      card({ href: note.path, icon: note.icon ?? DEFAULT_NOTE_ICON, title: note.title, text: note.description }),
    ),
  ];
  return cards.length ? `<ul class="cards${wide ? ' cards-wide' : ''}">${cards.join('')}</ul>` : '';
};

/**
 * Renders the breadcrumb trail; the last item is the current page and not a link.
 * @param {{ label: string, href?: string }[]} items
 * @returns {string} HTML.
 */
export const breadcrumbs = (items) =>
  `<nav class="breadcrumbs" aria-label="Breadcrumbs"><ol>${items
    .map((item) =>
      item.href
        ? `<li><a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a></li>`
        : `<li aria-current="page">${escapeHtml(item.label)}</li>`,
    )
    .join('')}</ol></nav>`;

/**
 * Renders one category of the section tree: a collapsible group with its sub-categories and notes.
 * @param {CategoryNode} node
 * @param {string} currentPath - Site path of the page being rendered.
 * @returns {string} HTML `<li>`.
 */
const treeCategory = (node, currentPath) => {
  const href = categoryHref(node.path);
  const current = currentPath === href ? ' aria-current="page"' : '';
  const items = [
    ...node.children.map((child) => treeCategory(child, currentPath)),
    ...node.notes.map(
      (note) =>
        `<li><a href="${escapeHtml(note.path)}"${note.path === currentPath ? ' aria-current="page"' : ''}>${escapeHtml(note.title)}</a></li>`,
    ),
  ];
  return `<li><details${currentPath.startsWith(href) ? ' open' : ''}><summary><a class="tree-category" href="${escapeHtml(href)}"${current}>${escapeHtml(node.title)}</a>${ICONS.chevron}</summary><ul>${items.join('')}</ul></details></li>`;
};

/**
 * Renders the left-hand section tree: collapsible categories with their notes, the current page highlighted.
 * @param {CategoryNode[]} tree
 * @param {string} currentPath - Site path of the page being rendered.
 * @returns {string} HTML.
 */
export const sectionTree = (tree, currentPath) =>
  `<aside class="tree" aria-label="${UI.sections}"><ul>${tree.map((node) => treeCategory(node, currentPath)).join('')}</ul></aside>`;

/**
 * Renders the previous/next page links.
 * @param {{ prev: PageLink|null, next: PageLink|null }} links
 * @returns {string} HTML ('' when there is neither).
 */
export const pager = ({ prev, next }) =>
  prev || next
    ? `<nav class="pager" aria-label="${UI.pager}">${
        prev
          ? `<a class="pager-prev" href="${escapeHtml(prev.href)}" rel="prev"><span>${UI.prevPage}</span><strong>« ${escapeHtml(prev.title)}</strong></a>`
          : '<span></span>'
      }${
        next
          ? `<a class="pager-next" href="${escapeHtml(next.href)}" rel="next"><span>${UI.nextPage}</span><strong>${escapeHtml(next.title)} »</strong></a>`
          : '<span></span>'
      }</nav>`
    : '';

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
export const windowFrame = (title, content, { className = '', controls = false } = {}) =>
  `<div class="window ${className}"><div class="window-bar"><span class="window-title">${escapeHtml(title)}</span>${controls ? windowControls : ''}</div><div class="window-body">${content}</div></div>`;
