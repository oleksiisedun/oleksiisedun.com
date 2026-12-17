// All interface text and site-wide constants in one place, so a second language can be added later.

/** Canonical origin of the deployed site (matches `src/CNAME`). */
export const SITE_URL = 'https://oleksiisedun.com';

export const AUTHOR = 'Oleksii Sedun';
/** Site name for link previews (og:site_name) and the PWA. */
export const SITE_NAME = 'oleksiisedun.com';
// Browser tab title of the home page and the suffix of every other page's title.
export const TITLE_NAME = '~';

/** Display names for note categories; an unknown category falls back to its slug. */
export const CATEGORY_NAMES = /** @type {Record<string, string>} */ ({
  ai: 'ШІ',
  medicine: 'Медицина',
  electronics: 'Електроніка',
});

export const UI = {
  lang: 'uk',
  tagline: 'Персональний простір інженера',
  home: 'Головна',
  skip: 'До основного вмісту',
  notes: 'Нотатки',
  bookmarks: 'Закладки',
  categories: 'Категорії',
  latestNotes: 'Останні нотатки',
  allNotes: 'Усі нотатки',
  sections: 'Розділи',
  toc: 'Зміст',
  menu: 'Меню',
  search: 'Пошук',
  searchPlaceholder: 'Шукати в нотатках і закладках',
  searchEmpty: 'Нічого не знайдено',
  searchClose: 'Закрити',
  theme: 'Змінити тему',
  discuss: 'Обговорити в Threads',
  emptyList: 'Тут поки порожньо.',
  notesCount: ['нотатка', 'нотатки', 'нотаток'],
  terminalTitle: 'Terminal',
  terminalHint: "Type 'help' to see available commands.",
  terminalInput: 'Terminal input',
  windowMinimize: 'Згорнути',
  windowMaximize: 'Розгорнути',
  windowClose: 'Закрити',
  notFoundTitle: 'Сторінку не знайдено',
  notFoundText: 'Тут нічого немає.',
  notFoundBack: 'На головну',
};

/**
 * Display name of a category.
 * @param {string} slug
 * @returns {string} Human-readable name.
 */
export const categoryName = (slug) => CATEGORY_NAMES[slug] ?? slug;

/**
 * Picks the Ukrainian plural form for a count (1 нотатка, 2 нотатки, 5 нотаток).
 * @param {number} count
 * @param {string[]} forms - [one, few, many].
 * @returns {string} The matching form.
 */
export const plural = (count, forms) => {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
  return forms[2];
};

/** Text the Threads splitter inserts into posts. */
export const THREADS_TEXT = {
  code: '[код — дивись на сайті]',
  table: '[таблиця — дивись на сайті]',
  readMore: 'Читати на сайті:',
};
