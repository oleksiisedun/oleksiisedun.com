export const PROMPT_TEXT = 'guest@oleksiisedun:~';

// Delay in ms between each typed character in the typewriter output effect; lower = faster
export const TYPING_DELAY = 5;

/**
 * @typedef {object} TrackerConfig
 * @property {string} icon - Font Awesome icon class (e.g. `fa-smoking-ban`), shown next to the label.
 * @property {string} label - Short heading for the tracker.
 * @property {string} prefix - Sentence lead-in, followed by the computed elapsed duration (e.g. "I haven't smoked for").
 * @property {string} date - Start date in `DD.MM.YYYY` format.
 */

/** @type {TrackerConfig[]} */
export const TRACKERS = [
  { icon: 'fa-smoking-ban', label: 'Smoke-Free', prefix: "I haven't smoked for", date: '25.02.2026' },
  { icon: 'fa-laptop-code', label: 'Working in IT', prefix: 'I have been working in IT for', date: '12.12.2011' },
];

// External endpoints
export const ANALYTICS_ENDPOINT = 'https://analytics.oleksiisedun.workers.dev/';
export const GITHUB_PROFILE_URL = 'https://github.com/oleksiisedun';

/** Contact links, shared by the page footer (build) and the `contact` terminal command. */
export const CONTACT_LINKS = [
  { label: 'GitHub', href: GITHUB_PROFILE_URL },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/oleksiisedun/' },
  { label: 'Email', href: 'mailto:oleksiisedun@gmail.com' },
];

// StackChan avatar tuning
export const STACKCHAN_MAX_TILT_DEG = 8;
export const STACKCHAN_MAX_PAN_X = 8; // px in the 200x200 SVG space
export const STACKCHAN_MAX_PAN_Y = 5;
export const STACKCHAN_BLINK_DURATION = 160; // ms
export const STACKCHAN_BLINK_MIN_INTERVAL = 2500;
export const STACKCHAN_BLINK_MAX_INTERVAL = 5500;
export const STACKCHAN_IDLE_SLEEP_MS = 45_000; // no input for this long -> falls asleep
export const STACKCHAN_BUBBLE_MS = 3500;
export const STACKCHAN_GREETING = 'Привіт! Я StackChan.';
export const STACKCHAN_PHRASES = [
  'Хочеш щось почитати?',
  'Спробуй команду help у терміналі.',
  'Ctrl K — пошук по нотатках.',
  'Потрійний тап — і щось станеться…',
  'Я просто стежу за курсором.',
];

// Terminal timing
export const SCROLL_REFLOW_DELAY = 50; // ms, allow DOM reflow before scrolling
export const MOBILE_KEYBOARD_DELAY = 300; // ms, wait for mobile keyboard animation

// Matrix rain tuning (triple-tap/triple-click StackChan easter egg)
export const MATRIX_CHARS = 'ｦｱｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾂﾃﾅﾆﾇﾈﾊﾋﾎﾏﾐﾑﾒﾔﾕﾗﾘﾜｲﾁﾄﾉﾌﾍﾓﾖﾙﾚﾛﾝ0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const MATRIX_COLOR = '#00FF41'; // authentic Matrix green, independent of the site theme
export const MATRIX_FONT_SIZE = 18; // px
export const MATRIX_FRAME_INTERVAL_MS = 40;
export const MATRIX_DROP_RESET_CHANCE = 0.975; // probability a column does NOT reset once past the bottom
export const MATRIX_TRIPLE_TAP_WINDOW_MS = 600;
// Whether to request fullscreen (hiding the mobile browser's address bar/toolbar) when the rain opens; off by default
export const MATRIX_HIDE_BROWSER_CHROME = false;

/**
 * @typedef {object} CommandConfig
 * @property {string|null} file - Static content filename under `commands/`, or `null` for a dynamic handler.
 * @property {string} description - Short description shown in `help`.
 */

/** @type {Record<string, CommandConfig>} */
export const COMMANDS = {
  help: { file: 'help.txt', description: 'List available commands' },
  skills: { file: 'skills.txt', description: 'My skills' },
  notes: { file: null, description: 'Latest notes' },
  contact: { file: null, description: 'How to reach me' },
  analytics: { file: null, description: 'Site analytics' },
  trackers: { file: null, description: 'Life trackers' },
  clear: { file: null, description: 'Clear the terminal' },
};

// Shared CSS class names (used by templates.js)
export const CSS_CLASS = {
  SECTION_HEADER: 'section-header',
  VALUE_TEXT: 'value-text',
  ERROR_TEXT: 'error-text',
  COMMAND_TOKEN: 'command-token',
  NOTE_TEXT: 'note-text',
};
