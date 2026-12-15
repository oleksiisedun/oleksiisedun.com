import { CSS_CLASS } from './config.js';
import { escapeHtml } from './html.js';

/**
 * @typedef {object} CountryStat
 * @property {string} country - The country name.
 * @property {number} views - The number of views from that country.
 */

/**
 * @typedef {object} AnalyticsData
 * @property {number} [totalVisits] - Total unique visitors.
 * @property {number} [totalViews] - Total page views.
 * @property {CountryStat[]} [topCountries] - Top countries by views.
 */

/**
 * Renders a bracketed, themed section header (e.g. `[CV]`).
 * @param {string} label
 * @returns {string}
 */
export const sectionHeader = (label) => `<span class="${CSS_CLASS.SECTION_HEADER}">[${label}]</span>`;

/**
 * Renders a highlighted value (e.g. a number) in the terminal's value color.
 * @param {string|number} value
 * @returns {string}
 */
export const valueSpan = (value) => `<span class="${CSS_CLASS.VALUE_TEXT}">${value}</span>`;

/**
 * Renders Cloudflare Analytics data as a terminal-style report.
 * @param {AnalyticsData} data - The analytics data to render.
 * @returns {string} HTML markup for the analytics report.
 */
export const generateAnalyticsTemplate = (data) => {
  let template = `${sectionHeader('Cloudflare Analytics')} (Last 30 Days)\n\n`;
  template += `Unique Visitors : ${valueSpan(data.totalVisits || 0)}\n`;
  template += `Page Views      : ${valueSpan(data.totalViews || 0)}\n\n`;

  if (data.topCountries && data.topCountries.length > 0) {
    const maxLen = Math.max(...data.topCountries.map((c) => c.country.length));
    const maxViews = Math.max(...data.topCountries.map((c) => String(c.views).length));
    const separator = '-'.repeat(maxLen + maxViews + 5);
    template += `Views by Top Countries:\n`;
    template += `${separator}\n`;
    data.topCountries.forEach((c) => {
      template += `${c.country.padEnd(maxLen)} | ${valueSpan(c.views)}\n`;
    });
    template += separator;
  }

  template += `\n`;
  return template;
};

/**
 * @typedef {object} RenderedTracker
 * @property {string} icon - Font Awesome icon class (e.g. `fa-smoking-ban`).
 * @property {string} label - Short heading for the tracker.
 * @property {string} sentence - Full HTML sentence describing the elapsed duration.
 */

/**
 * Renders all life trackers as a single screen, one icon-labeled block per tracker.
 * @param {RenderedTracker[]} trackers
 * @returns {string} HTML markup for the trackers report.
 */
export const generateTrackersTemplate = (trackers) => {
  let template = `${sectionHeader('Trackers')}\n\n`;
  template += trackers
    .map(({ icon, label, sentence }) => `<i class="fas ${icon}"></i> ${label}\n  ${sentence}`)
    .join('\n\n');
  template += '\n';
  return template;
};

/**
 * Renders the "connecting to analytics" loading message.
 * @returns {string} HTML markup for the loading message.
 */
export const analyticsConnectingTemplate = () =>
  `<span class="${CSS_CLASS.SECTION_HEADER}"><i class='fas fa-chart-line'></i> Connecting to Analytics Data Network...</span>`;

/**
 * Wraps a message in an error span.
 * @param {string} message
 * @returns {string}
 */
export const errorSpan = (message) => `<span class="${CSS_CLASS.ERROR_TEXT}">${message}</span>`;

/**
 * Renders a "command not found" message with a grid of available commands.
 * @param {string} command - The unrecognized command name.
 * @param {Record<string, unknown>} commands - The COMMANDS registry (keys are command names).
 * @returns {string} HTML markup for the error message.
 */
export const generateUnknownCommandTemplate = (command, commands) => {
  const names = Object.keys(commands);
  const maxLen = Math.max(...names.map((n) => n.length));
  const columns = 3;

  let rows = '';
  for (let i = 0; i < names.length; i += columns) {
    const cells = names
      .slice(i, i + columns)
      .map((n) => `<span class="${CSS_CLASS.COMMAND_TOKEN}">${n.padEnd(maxLen)}</span>`);
    rows += `  ${cells.join('   ')}\n`;
  }

  return (
    `${errorSpan(`Command not found: ${command}`)}\n\n` +
    `Available commands:\n${rows}\n` +
    `Type 'help' for more information.\n`
  );
};

/**
 * @typedef {object} NoteSummary
 * @property {string} title
 * @property {string} path - Site path of the note.
 * @property {string} date - ISO date.
 * @property {string} categoryName - Display name of the note's category.
 */

/**
 * Renders the latest notes as a dated list of links.
 * @param {NoteSummary[]} notes - Newest first.
 * @returns {string} HTML markup for the notes listing.
 */
export const generateNotesTemplate = (notes) => {
  if (notes.length === 0) return `${sectionHeader('Notes')}\n\nNo notes yet.\n`;
  const rows = notes
    .map(
      (note) =>
        `${valueSpan(note.date)}  <a href="${escapeHtml(note.path)}">${escapeHtml(note.title)}</a> ` +
        `<span class="${CSS_CLASS.NOTE_TEXT}">${escapeHtml(note.categoryName)}</span>`,
    )
    .join('\n');
  return `${sectionHeader('Notes')}\n\n${rows}\n\nAll notes: <a href="/notes/">/notes/</a>\n`;
};

/**
 * Renders contact links, one per line with aligned labels.
 * @param {{ label: string, href: string }[]} links
 * @returns {string} HTML markup for the contact list.
 */
export const generateContactTemplate = (links) => {
  const width = Math.max(...links.map((link) => link.label.length));
  const rows = links
    .map(
      (link) =>
        `${link.label.padEnd(width)}  <a href="${escapeHtml(link.href)}">${escapeHtml(link.href.replace(/^mailto:/, ''))}</a>`,
    )
    .join('\n');
  return `${sectionHeader('Contact')}\n\n${rows}\n`;
};
