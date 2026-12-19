// Client behavior for the generated pages: theme toggle, mobile menu, collapsible table of contents, search,
// the Al avatar and (on the home page) the terminal.

import { COMMAND_EVENT, AL_COMMAND_REACTIONS, AL_GREETING, AL_THEME_REACTIONS, AL_WINDOW_REACTIONS } from './config.js';
import { initLogoEffect } from './logo-effect.js';
import { removeLegacyServiceWorker } from './legacy-sw-cleanup.js';
import { pickPhrase } from './al-emotions.js';
import { Al } from './al.js';

const MOBILE_QUERY = '(max-width: 56rem)';
const SEARCH_DEBOUNCE_MS = 150;
const SEARCH_MAX_RESULTS = 8;

/**
 * Persists and applies the chosen theme.
 * @param {string} theme - "dark" or "light".
 * @returns {void}
 */
const setTheme = (theme) => {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem('theme', theme);
  } catch {
    // Storage can be blocked; the theme then only lasts for this page view.
  }
};

/**
 * Wires the theme toggle button.
 * @returns {void}
 */
const initTheme = () => {
  document.querySelector('[data-theme-toggle]')?.addEventListener('click', () => {
    setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
  });
};

/**
 * Wires the burger button and closes the menu after following a link inside it.
 * @returns {void}
 */
const initMenu = () => {
  const toggle = document.querySelector('[data-menu-toggle]');
  if (!toggle) return;
  /**
   * @param {boolean} open
   * @returns {void}
   */
  const setOpen = (open) => {
    document.body.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  };
  toggle.addEventListener('click', () => setOpen(!document.body.classList.contains('menu-open')));
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !document.body.classList.contains('menu-open')) return;
    setOpen(false);
    /** @type {HTMLElement} */ (toggle).focus();
  });
  document.addEventListener('click', (event) => {
    const target = /** @type {Element} */ (event.target);
    if (!document.body.classList.contains('menu-open')) return;
    if (target.closest('.site-menu a') || !target.closest('.site-header, .tree')) setOpen(false);
  });
};

/**
 * Collapses the table of contents on small screens; it stays open on desktop.
 * @returns {void}
 */
const initToc = () => {
  const toc = /** @type {HTMLDetailsElement|null} */ (document.querySelector('details.toc'));
  if (toc && matchMedia(MOBILE_QUERY).matches) toc.open = false;
};

/**
 * Builds one search result `<li>` from Pagefind data.
 * @param {{ url: string, excerpt: string, meta: { title?: string } }} data
 * @returns {HTMLLIElement} The list item.
 */
const resultItem = (data) => {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.href = data.url;
  link.textContent = data.meta.title ?? data.url;
  const excerpt = document.createElement('p');
  // Pagefind returns the excerpt as HTML-escaped text with <mark> around matches.
  excerpt.innerHTML = data.excerpt;
  item.append(link, excerpt);
  return item;
};

/**
 * Wires the Ctrl K search dialog backed by the Pagefind index generated at build time.
 * @returns {void}
 */
const initSearch = () => {
  const dialog = /** @type {HTMLDialogElement|null} */ (document.querySelector('#search'));
  const input = /** @type {HTMLInputElement|null} */ (document.querySelector('[data-search-input]'));
  const list = /** @type {HTMLElement|null} */ (document.querySelector('[data-search-results]'));
  if (!dialog || !input || !list) return;

  /** @type {any} */
  let pagefind;
  /** @type {number|undefined} */
  let timer;

  /**
   * Runs a query and renders the top results.
   * @param {string} query
   * @returns {Promise<void>}
   */
  const run = async (query) => {
    list.replaceChildren();
    if (!query.trim()) return;
    try {
      const indexUrl = '/pagefind/pagefind.js';
      if (!pagefind) {
        pagefind = await import(/* webpackIgnore: true */ indexUrl);
        await pagefind.options({ baseUrl: '/' });
      }
      const { results } = await pagefind.search(query);
      const items = await Promise.all(results.slice(0, SEARCH_MAX_RESULTS).map((result) => result.data()));
      list.replaceChildren(...items.map(resultItem));
      if (!items.length) {
        const empty = document.createElement('li');
        empty.textContent = list.dataset.empty ?? '';
        list.append(empty);
      }
    } catch {
      // No index (e.g. served straight from src/ in development): leave the list empty.
    }
  };

  document.querySelectorAll('[data-search-open]').forEach((button) => {
    button.addEventListener('click', () => dialog.showModal());
  });
  document.querySelector('[data-search-close]')?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => run(input.value), SEARCH_DEBOUNCE_MS);
  });
  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (dialog.open) dialog.close();
      else dialog.showModal();
    }
  });
};

/**
 * Lets the robot comment on clicks on the terminal window buttons.
 * @param {Al} robot
 * @returns {void}
 */
const initWindowControls = (robot) => {
  document.querySelectorAll('[data-window-action]').forEach((button) => {
    const action = /** @type {keyof typeof AL_WINDOW_REACTIONS} */ (button.getAttribute('data-window-action'));
    button.addEventListener('click', () => {
      const { emotion, phrases } = AL_WINDOW_REACTIONS[action];
      robot.react(emotion, pickPhrase(phrases, robot.lastPhrase));
    });
  });
};

/**
 * Lets the robot comment on theme switches (the theme itself is already applied by `initTheme`).
 * @param {Al} robot
 * @returns {void}
 */
const initThemeReactions = (robot) => {
  document.querySelector('[data-theme-toggle]')?.addEventListener('click', () => {
    const theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
    const { emotion, phrases } = AL_THEME_REACTIONS[theme];
    robot.react(emotion, pickPhrase(phrases, robot.lastPhrase));
  });
};

/**
 * Lets the robot comment on commands typed in the terminal.
 * @param {Al} robot
 * @returns {void}
 */
const initCommandReactions = (robot) => {
  document.addEventListener(COMMAND_EVENT, (event) => {
    const { command, known } = /** @type {CustomEvent<{ command: string, known: boolean }>} */ (event).detail;
    const key = command === '' ? 'empty' : known ? command : 'unknown';
    const reaction = AL_COMMAND_REACTIONS[/** @type {keyof typeof AL_COMMAND_REACTIONS} */ (key)];
    if (reaction) robot.react(reaction.emotion, pickPhrase(reaction.phrases, robot.lastPhrase));
  });
};

/**
 * Creates the Al robots, greets from the hero one, and boots the terminal if the page has one.
 * @returns {void}
 */
const initAvatarAndTerminal = () => {
  document.querySelectorAll('[data-al]').forEach((host) => {
    const robot = new Al(/** @type {HTMLElement} */ (host));
    if (host.hasAttribute('data-greet')) {
      robot.say(AL_GREETING);
      initWindowControls(robot);
      initCommandReactions(robot);
      initThemeReactions(robot);
    }
  });
  if (document.getElementById('terminal')) {
    import('./terminal.js').then(({ Terminal }) => new Terminal());
  }
};

document.querySelectorAll('[data-logo]').forEach((logo) => initLogoEffect(/** @type {HTMLElement} */ (logo)));
initTheme();
initMenu();
initToc();
initSearch();
initAvatarAndTerminal();
removeLegacyServiceWorker().catch(() => {});
