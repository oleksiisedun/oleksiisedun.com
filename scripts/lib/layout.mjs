// Shared page shell: head (meta, fonts, theme), header with navigation, search dialog, footer.

import { CONTACT_LINKS } from '../../src/js/config.js';
import { escapeHtml } from './render.mjs';
import { AUTHOR, SITE_NAME, SITE_URL, TITLE_NAME, UI } from './strings.mjs';

/**
 * Wraps path data in the shared 24x24 icon `<svg>`.
 * @param {string} inner - SVG child elements.
 * @param {string} [attrs] - Extra attributes (fill/stroke).
 * @param {string} [extraClass] - Extra CSS classes.
 * @returns {string} SVG markup.
 */
const svg = (inner, attrs = '', extraClass = '') =>
  `<svg class="icon ${extraClass}" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" ${attrs}>${inner}</svg>`;
const stroke = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';

export const ICONS = {
  search: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', stroke),
  chevron: svg('<path d="m9 6 6 6-6 6"/>', stroke, 'tree-chevron'),
  menu: svg('<path d="M4 6h16M4 12h16M4 18h16"/>', stroke, 'icon-menu'),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>', stroke, 'icon-close'),
  sun: svg(
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    stroke,
    'icon-sun',
  ),
  github: svg(
    '<path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/>',
    'fill="currentColor"',
  ),
  threads: svg(
    '<path d="M18.263 11.097c-.03-3.486-1.92-5.586-5.111-5.586-2.13 0-3.922.963-4.863 2.499l2.062 1.438c.535-.843 1.272-1.543 2.628-1.543 1.528 0 2.318.85 2.544 2.431a15 15 0 0 0-2.236-.173c-4.125 0-6.068 1.867-6.068 4.336s1.943 3.99 4.804 3.99c3.139 0 5.013-2.115 5.781-4.735.798.361 1.348 1.204 1.348 2.47 0 3.387-3.907 5.232-7.22 5.232-4.885 0-8.077-3.207-8.077-8.424 0-6.392 4.223-10.487 9.9-10.487 3.808 0 5.69 1.671 6.97 3.914l2.108-1.475C21.44 2.078 18.331 0 13.663 0 6.227 0 1.168 5.277 1.168 12.934c0 7 4.953 11.066 10.856 11.066 4.878 0 9.809-2.846 9.809-7.716 0-2.545-1.46-4.231-3.569-5.187m-6.33 4.855c-1.077 0-2.026-.512-2.026-1.453 0-1.483 1.822-1.934 3.606-1.934.678 0 1.34.045 1.927.173-.422 1.927-1.671 3.215-3.508 3.214Z"/>',
    'fill="currentColor"',
  ),
  email: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>', stroke),
  moon: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>', stroke, 'icon-moon'),
};

// Only the home page has a terminal; its output uses Font Awesome icons.
const TERMINAL_HEAD = `<link rel="stylesheet" href="/css/terminal.css">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">`;

// Runs before first paint so the saved (or system) theme never flashes.
const THEME_BOOT = `try{const t=localStorage.getItem('theme')||(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');document.documentElement.dataset.theme=t}catch{}`;

const FONT_PRELOADS = ['latin', 'cyrillic']
  .map(
    (subset) =>
      `<link rel="preload" href="/fonts/jetbrains-mono-${subset}-400-normal.woff2" as="font" type="font/woff2" crossorigin>`,
  )
  .join('\n');

/**
 * Renders the top navigation, search trigger and theme toggle.
 * @param {'notes'|'bookmarks'|null} section - Marks the matching link as current.
 * @returns {string} HTML.
 */
const header = (section) => {
  /**
   * @param {'notes'|'bookmarks'} key
   * @returns {string} A nav link, marked current when it matches the section.
   */
  const link = (key) => `<a href="/${key}/"${section === key ? ' aria-current="page"' : ''}>${UI[key]}</a>`;
  return `<header class="site-header">
<a class="logo" href="/" aria-label="${SITE_NAME}" data-logo><span class="logo-text">${SITE_NAME}</span></a>
<button class="icon-btn burger" type="button" aria-label="${UI.menu}" aria-expanded="false" aria-controls="site-menu" data-menu-toggle>${ICONS.menu}${ICONS.close}</button>
<div class="site-menu" id="site-menu">
<nav class="site-nav" aria-label="${UI.menu}">${link('notes')}${link('bookmarks')}</nav>
</div>
<div class="site-actions">
<button class="search-btn" type="button" aria-label="${UI.search}" data-search-open>${ICONS.search}<span>${UI.search}</span><kbd>Ctrl K</kbd></button>
<button class="icon-btn" type="button" aria-label="${UI.theme}" data-theme-toggle>${ICONS.sun}${ICONS.moon}</button>
</div>
</header>`;
};

const searchDialog = `<dialog class="search" id="search" aria-label="${UI.search}">
<div class="search-box">
<input type="search" placeholder="${UI.searchPlaceholder}" aria-label="${UI.search}" autocomplete="off" data-search-input>
<button class="icon-btn" type="button" aria-label="${UI.searchClose}" data-search-close>✕</button>
</div>
<ul class="search-results" data-search-results data-empty="${UI.searchEmpty}"></ul>
</dialog>`;

const footer = `<footer class="site-footer">
<span>© ${new Date().getFullYear()} ${AUTHOR}</span>
<nav class="footer-links" aria-label="Contacts">
${CONTACT_LINKS.map((link) => `<a href="${link.href}"${link.href.startsWith('http') ? ' target="_blank" rel="noopener noreferrer"' : ''} aria-label="${link.label}" title="${link.label}">${ICONS[link.icon]}</a>`).join('\n')}
</nav>
</footer>`;

/**
 * Wraps page content in the full HTML document.
 * @param {{ title: string, trail?: string[], description?: string, path: string, type?: 'website'|'article', section?: 'notes'|'bookmarks'|null, terminal?: boolean, docs?: boolean, body: string }} page
 * `docs` lets the page use the full width (the section tree sits at the left edge, see `.docs-layout`).
 * `trail` is the path shown in the browser tab as `~/a/b` (default: just the title).
 * @returns {string} Full HTML document.
 */
export const renderPage = ({
  title,
  trail,
  description = '',
  path,
  type = 'website',
  section = null,
  terminal = false,
  docs = false,
  body,
}) => {
  const fullTitle = path === '/' ? TITLE_NAME : `${TITLE_NAME}/${(trail ?? [title]).join('/')}`;
  const url = `${SITE_URL}${path}`;
  return `<!DOCTYPE html>
<html lang="${UI.lang}" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(fullTitle)}</title>
<meta name="description" content="${escapeHtml(description || UI.tagline)}">
<link rel="canonical" href="${escapeHtml(url)}">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description || UI.tagline)}">
<meta property="og:type" content="${type}">
<meta property="og:url" content="${escapeHtml(url)}">
<meta property="og:site_name" content="${SITE_NAME}">
<link rel="icon" href="/icons/icon.svg" type="image/svg+xml">
<link rel="icon" href="/icons/icon-192.png" type="image/png">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
${FONT_PRELOADS}
<link rel="stylesheet" href="/css/site.css">
<link rel="stylesheet" href="/css/al.css">
${terminal ? TERMINAL_HEAD : ''}
<script>${THEME_BOOT}</script>
<script type="module" src="/js/site.js"></script>
</head>
<body>
<a class="skip-link" href="#main">${UI.skip}</a>
${header(section)}
<main id="main"${docs ? ' class="main-docs"' : ''}>
${body}
</main>
${footer}
${searchDialog}
</body>
</html>
`;
};
