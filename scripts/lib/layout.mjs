// Shared page shell: head (meta, fonts, theme), header with navigation, search dialog, footer.

import { CONTACT_LINKS } from '../../src/js/config.js';
import { escapeHtml } from './render.mjs';
import { AUTHOR, SITE_URL, TITLE_NAME, UI } from './strings.mjs';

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
  menu: svg('<path d="M4 6h16M4 12h16M4 18h16"/>', stroke),
  sun: svg(
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    stroke,
    'icon-sun',
  ),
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
 * @param {boolean} mini - Whether to show the small StackChan next to the logo.
 * @returns {string} HTML.
 */
const header = (section, mini) => {
  /**
   * @param {'notes'|'bookmarks'} key
   * @returns {string} A nav link, marked current when it matches the section.
   */
  const link = (key) => `<a href="/${key}/"${section === key ? ' aria-current="page"' : ''}>${UI[key]}</a>`;
  return `<header class="site-header">
<a class="logo" href="/" aria-label="oleksiisedun" data-logo><span class="logo-text">oleksiisedun</span></a>
${mini ? '<div class="stackchan stackchan-mini" data-stackchan></div>' : ''}
<button class="icon-btn burger" type="button" aria-label="${UI.menu}" aria-expanded="false" aria-controls="site-menu" data-menu-toggle>${ICONS.menu}</button>
<div class="site-menu" id="site-menu">
<nav class="site-nav" aria-label="${UI.menu}">${link('notes')}${link('bookmarks')}</nav>
<div class="site-actions">
<button class="search-btn" type="button" data-search-open>${ICONS.search}<span>${UI.search}</span><kbd>Ctrl K</kbd></button>
<button class="icon-btn" type="button" aria-label="${UI.theme}" data-theme-toggle>${ICONS.sun}${ICONS.moon}</button>
</div>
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
${CONTACT_LINKS.map((link) => `<a href="${link.href}" rel="noopener">${link.label}</a>`).join('\n')}
</nav>
</footer>`;

/**
 * Wraps page content in the full HTML document.
 * @param {{ title: string, description?: string, path: string, type?: 'website'|'article', section?: 'notes'|'bookmarks'|null, terminal?: boolean, body: string }} page
 * @returns {string} Full HTML document.
 */
export const renderPage = ({
  title,
  description = '',
  path,
  type = 'website',
  section = null,
  terminal = false,
  body,
}) => {
  const fullTitle = path === '/' ? TITLE_NAME : `${title} · ${TITLE_NAME}`;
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
<meta property="og:site_name" content="${AUTHOR}">
<link rel="icon" href="/icons/icon.svg" type="image/svg+xml">
<link rel="icon" href="/icons/icon-192.png" type="image/png">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<link rel="manifest" href="/manifest.json">
${FONT_PRELOADS}
<link rel="stylesheet" href="/css/site.css">
<link rel="stylesheet" href="/css/stackchan.css">
${terminal ? TERMINAL_HEAD : ''}
<script>${THEME_BOOT}</script>
<script type="module" src="/js/site.js"></script>
</head>
<body>
<a class="skip-link" href="#main">${UI.skip}</a>
${header(section, path !== '/')}
<main id="main">
${body}
</main>
${footer}
${searchDialog}
</body>
</html>
`;
};
