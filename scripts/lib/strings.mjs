// All interface text and site-wide constants in one place, the interface is English; notes may be written in any of `NOTE_LANGS`.

/** Canonical origin of the deployed site (matches `src/CNAME`). */
export const SITE_URL = 'https://oleksiisedun.com';

export const AUTHOR = 'Oleksii Sedun';
/** Site name for link previews (og:site_name). */
export const SITE_NAME = 'oleksiisedun.com';
// Browser tab title of the home page and the suffix of every other page's title.
export const TITLE_NAME = '~';

/** Icons used when a note or category has no `icon` of its own. */
export const DEFAULT_NOTE_ICON = '📄';
export const DEFAULT_CATEGORY_ICON = '📁';

export const UI = {
  lang: 'en',
  tagline: "An Engineer's Personal Space",
  home: 'Home',
  skip: 'Skip to main content',
  notes: 'Notes',
  bookmarks: 'Bookmarks',
  categories: 'Categories',
  latestNotes: 'Latest notes',
  allNotes: 'All notes',
  prevPage: 'Previous page',
  nextPage: 'Next page',
  pager: 'Pages',
  sections: 'Sections',
  toc: 'Contents',
  menu: 'Menu',
  search: 'Search',
  searchPlaceholder: 'Search notes and bookmarks',
  searchEmpty: 'Nothing found',
  searchClose: 'Close',
  theme: 'Toggle theme',
  discuss: 'Discuss on Threads',
  emptyList: 'Nothing here yet.',
  notesCount: ['note', 'notes'],
  terminalTitle: 'Terminal',
  terminalHint: "Type 'help' to see available commands.",
  terminalInput: 'Terminal input',
  windowMinimize: 'Minimize',
  windowMaximize: 'Maximize',
  windowClose: 'Close',
  notFoundTitle: 'Page not found',
  notFoundText: 'There is nothing here.',
  notFoundBack: 'Back to home',
};

/**
 * Picks the English plural form for a count (1 note, 2 notes).
 * @param {number} count
 * @param {string[]} forms - [one, other].
 * @returns {string} The matching form.
 */
export const plural = (count, forms) => (count === 1 ? forms[0] : forms[1]);

/** Languages a note can be written in (frontmatter `lang`); notes without it use the site language. */
export const NOTE_LANGS = ['en', 'uk'];

/** Text the Threads splitter inserts into posts, per note language. */
export const THREADS_TEXT = {
  en: { code: '[code — see the site]', table: '[table — see the site]', readMore: 'Read on the site:' },
  uk: { code: '[код — дивись на сайті]', table: '[таблиця — дивись на сайті]', readMore: 'Читати на сайті:' },
};
