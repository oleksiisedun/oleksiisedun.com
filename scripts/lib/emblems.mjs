// Custom SVG icons for categories and notes: there is no emoji for everything (a quadcopter, for one).
// A page opts in with `icon: svg:<name>` in its frontmatter. Pure.

import { escapeHtml } from './render.mjs';

/** Frontmatter prefix that selects an emblem instead of an emoji. */
const EMBLEM_PREFIX = 'svg:';

/**
 * Wraps shapes in the shared 24x24 emblem `<svg>` that follows the text color and size.
 * @param {string} inner - SVG shapes.
 * @returns {string} Markup.
 */
const emblem = (inner) =>
  `<svg class="emblem" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" aria-hidden="true">${inner}</svg>`;

/** Emblems by name. Shapes use `currentColor`, so they work in both themes. */
export const EMBLEMS = {
  // Quadcopter seen from above: four propeller guards, crossed arms, a body with a hole.
  drone: emblem(
    '<circle cx="6" cy="6" r="4.4"/><circle cx="18" cy="6" r="4.4"/><circle cx="6" cy="18" r="4.4"/><circle cx="18" cy="18" r="4.4"/>' +
      '<path d="M6 6 18 18M18 6 6 18" stroke-width="2.6"/>' +
      '<g fill="currentColor" stroke="none"><circle cx="6" cy="6" r="1.5"/><circle cx="18" cy="6" r="1.5"/><circle cx="6" cy="18" r="1.5"/><circle cx="18" cy="18" r="1.5"/>' +
      '<path fill-rule="evenodd" d="M12 8.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 1 0 0-7.2zM12 10.6a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 1 1 0-2.8z"/></g>',
  ),
};

/**
 * Renders a frontmatter `icon` value: an emblem for `svg:<name>`, otherwise the escaped emoji.
 * @param {string} icon - Emoji or `svg:<name>`.
 * @returns {string} HTML.
 */
export const renderIcon = (icon) => {
  if (!icon.startsWith(EMBLEM_PREFIX)) return escapeHtml(icon);
  const name = icon.slice(EMBLEM_PREFIX.length);
  if (!Object.hasOwn(EMBLEMS, name)) throw new Error(`Unknown emblem "${name}" in icon "${icon}"`);
  return EMBLEMS[name];
};
