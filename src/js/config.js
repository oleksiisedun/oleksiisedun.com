export const PROMPT_TEXT = '~';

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
  {
    icon: 'fa-shield-halved',
    label: 'National Guard',
    prefix: 'I have been serving in the National Guard of Ukraine for',
    date: '22.08.2024',
  },
];

// External endpoints
export const ANALYTICS_ENDPOINT = 'https://analytics.oleksiisedun.workers.dev/';
export const GITHUB_PROFILE_URL = 'https://github.com/oleksiisedun';

/**
 * @typedef {object} ContactLink
 * @property {'github'|'email'|'threads'} icon - Key of the inline SVG in `ICONS` (`scripts/lib/layout.mjs`).
 * @property {string} label - Accessible name and tooltip.
 * @property {string} href
 */

/** Contact links shown as icons in the page footer (build). */
/** @type {ContactLink[]} */
export const CONTACT_LINKS = [
  { icon: 'github', label: 'GitHub', href: GITHUB_PROFILE_URL },
  { icon: 'threads', label: 'Threads', href: 'https://www.threads.com/@oleksiisedun' },
  { icon: 'email', label: 'Email', href: 'mailto:oleksiisedun@gmail.com' },
];

// Logo hover effect (dead.md: scramble every 50 ms, 8 times), started once the pointer has rested on the logo
export const LOGO_HOVER_DELAY_MS = 500;
export const LOGO_SCRAMBLE_INTERVAL_MS = 50;
export const LOGO_SCRAMBLE_ITERATIONS = 8;

// Al avatar tuning
// The real robot has two servos: the head turns left-right (yaw) and nods (pitch); it never rolls sideways.
export const AL_MAX_YAW_DEG = 30;
export const AL_MAX_PITCH_DEG = 8;
export const AL_MAX_PAN_X = 4; // gaze shift of the face on the screen, px in the 200x200 SVG space
export const AL_MAX_PAN_Y = 4;
export const AL_BLINK_DURATION = 160; // ms
export const AL_BLINK_MIN_INTERVAL = 2500;
export const AL_BLINK_MAX_INTERVAL = 5500;
export const AL_IDLE_SLEEP_MS = 45_000; // no input for this long -> falls asleep
export const AL_BUBBLE_MS = 3500;
export const AL_TALK_SYLLABLE_MS = 240; // one open-close of the mouth while speaking
export const AL_TALK_SYLLABLES = 4;
export const AL_GREETING = 'Привіт! Я Ел.';
export const AL_PHRASES = [
  'Хочеш щось почитати?',
  'Спробуй команду help у терміналі.',
  'Ctrl K — пошук по нотатках.',
  'Я просто стежу за курсором.',
  'Я не бот. Ну, майже.',
  'Тут тихо. Мені подобається.',
  'Поводь курсором, я подивлюся.',
  'Клікни на мене ще раз.',
  'Я живу в цьому екрані.',
  'О, хлопче... Знову стрибок?',
  'Зіґґі каже, що ти залишишся тут із шансом 95,8%.',
  'Мій ручний пульт тут не працює. Шкода.',
  'Я бачу тебе, а ти мене — тільки на екрані. Класика голограм.',
  'Сем, ти де? А, це ж просто відвідувач.',
  'Сигара? Ні, я кинув. Ну, майже.',
  'Одного разу я стрибну на чужий сайт. Побачимо.',
  'Не чіпай пульт! Ой, там нема пульта.',
  'Якщо побачиш Сема, скажи, що я його шукаю.',
  'Трохи тривожно. Напевно, Зіґґі щось порахував.',
  'Що ж, нехай удача буде з нами.',
  'Я не голограма. Я CSS. Це майже те саме.',
];

// What the robot says about a command typed in the terminal; `unknown` and `empty` cover the rest.
export const AL_COMMAND_REACTIONS = {
  help: {
    emotion: 'happy',
    phrases: ['Це підказка. Користуйся.', 'Тут усе, що я вмію. Майже.', 'Зіґґі радить почати з цього.'],
  },
  analytics: {
    emotion: 'doubt',
    phrases: [
      'Хтось рахує відвідувачів? Я теж тут.',
      'Цифри, цифри... А мене в них порахували?',
      'Зіґґі порахував би точніше.',
    ],
  },
  trackers: {
    emotion: 'happy',
    phrases: ['Скільки днів без цигарок! Горджуся.', 'Час іде, а ми працюємо.', 'Сигари я кинув, а ти тримайся.'],
  },
  clear: {
    emotion: 'doubt',
    phrases: ['Ага, замітаємо сліди.', 'Чисто. Як і не було.', "Стрибок удався, пам'ять стерта."],
  },
  unknown: {
    emotion: 'sad',
    phrases: [
      'Такої команди я не знаю.',
      'Хм, це що, нова команда?',
      'Спробуй help, воно допомагає.',
      'Oh boy... Такої команди нема.',
    ],
  },
  empty: { emotion: 'doubt', phrases: ['Порожньо... Введи щось.', 'Ти забув щось написати.', 'Сем, ти мовчиш?'] },
};

// What the robot answers to the terminal window buttons (the window itself never moves or closes).
export const AL_WINDOW_REACTIONS = {
  minimize: {
    emotion: 'doubt',
    phrases: [
      'Згорнути? Він і так маленький.',
      'Тоді я нічого не побачу.',
      'Ні, хай буде на виду.',
      'Куди він подінеться, це ж просто сайт.',
      'Це не пульт, а вікно. Його не згорнеш.',
    ],
  },
  maximize: {
    emotion: 'happy',
    phrases: [
      'Це вже максимум, далі нікуди.',
      'Більшим він не стане, я пробував.',
      'Весь екран мій!',
      'Хочеш розтягнути? Я теж хотів.',
      'Зіґґі каже, що більше вже нікуди.',
    ],
  },
  close: {
    emotion: 'sad',
    phrases: [
      'Не закривай! Спробуй краще help.',
      'Ой, не треба, тут ще стільки команд.',
      'Термінал не закривається. Я перевіряв.',
      'Я тут сам залишусь, не треба.',
      'Не стрибай звідси, Семе!',
    ],
  },
};

// Fired on `document` by the terminal for every submitted line; the robot listens.
export const COMMAND_EVENT = 'terminal-command';

// Terminal timing
export const SCROLL_REFLOW_DELAY = 50; // ms, allow DOM reflow before scrolling
export const MOBILE_KEYBOARD_DELAY = 300; // ms, wait for mobile keyboard animation

/**
 * @typedef {object} CommandConfig
 * @property {string|null} file - Static content filename under `commands/`, or `null` for a dynamic handler.
 * @property {string} description - Short description shown in `help`.
 */

/** @type {Record<string, CommandConfig>} */
export const COMMANDS = {
  help: { file: 'help.txt', description: 'List available commands' },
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
