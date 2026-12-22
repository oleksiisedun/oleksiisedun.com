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
  { icon: 'fa-heart', label: 'Relationship', prefix: 'I have been in a relationship for', date: '14.08.2011' },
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
export const AL_BUBBLE_MS = 5000;
export const AL_TALK_SYLLABLE_MS = 240; // one open-close of the mouth while speaking
export const AL_TALK_SYLLABLES = 4;

/**
 * @typedef {object} Phrase
 * @property {string} uk
 * @property {string} en
 */

/**
 * Pairs a Ukrainian line with its English twin (Al speaks both languages; one of them is said at random).
 * @param {string} uk
 * @param {string} en
 * @returns {Phrase} The pair.
 */
export const bilingual = (uk, en) => ({ uk, en });

export const AL_GREETING = bilingual('Привіт! Я Ел.', "Hi! I'm Al.");
export const AL_PHRASES = [
  bilingual('Хочеш щось почитати?', 'Want to read something?'),
  bilingual('Спробуй команду help у терміналі.', 'Try the help command in the terminal.'),
  bilingual('Лупа вгорі шукає по нотатках.', 'The magnifier up top searches the notes.'),
  bilingual('Я просто стежу за курсором.', "I'm just following the cursor."),
  bilingual('Я не бот. Ну, майже.', "I'm not a bot. Well, almost."),
  bilingual('Тут тихо. Мені подобається.', "It's quiet here. I like it."),
  bilingual('Поводь курсором, я подивлюся.', 'Move your cursor, I will watch.'),
  bilingual('Клікни на мене ще раз.', 'Click on me again.'),
  bilingual('Я живу в цьому екрані.', 'I live inside this screen.'),
  bilingual('О, хлопче... Знову стрибок?', 'Oh boy... Another jump?'),
  bilingual(
    'Зіґґі каже, що ти залишишся тут із шансом 95,8%.',
    'Ziggy says there is a 95.8% chance you will stay here.',
  ),
  bilingual('Мій ручний пульт тут не працює. Шкода.', "My handlink doesn't work here. Too bad."),
  bilingual(
    'Я бачу тебе, а ти мене — тільки на екрані. Класика голограм.',
    'I see you, you see me only on the screen. Classic hologram.',
  ),
  bilingual('Сем, ти де? А, це ж просто відвідувач.', "Sam, where are you? Oh, it's just a visitor."),
  bilingual('Сигара? Ні, я кинув. Ну, майже.', 'A cigar? No, I quit. Well, almost.'),
  bilingual('Одного разу я стрибну на чужий сайт. Побачимо.', "One day I'll leap onto someone else's site. We'll see."),
  bilingual('Не чіпай пульт! Ой, там нема пульта.', "Don't touch the handlink! Oh, there isn't one."),
  bilingual('Якщо побачиш Сема, скажи, що я його шукаю.', "If you see Sam, tell him I'm looking for him."),
  bilingual(
    'Трохи тривожно. Напевно, Зіґґі щось порахував.',
    'Feeling a bit uneasy. Ziggy must have calculated something.',
  ),
  bilingual('Що ж, нехай удача буде з нами.', 'Well, may luck be with us.'),
  bilingual('Я не голограма. Я CSS. Це майже те саме.', "I'm not a hologram. I'm CSS. Almost the same thing."),
];

// What the robot says about a command typed in the terminal; `unknown` and `empty` cover the rest.
export const AL_COMMAND_REACTIONS = {
  help: {
    emotion: 'happy',
    phrases: [
      bilingual('Це підказка. Користуйся.', "That's the help. Use it."),
      bilingual('Тут усе, що я вмію. Майже.', 'Everything I can do is here. Almost.'),
      bilingual('Зіґґі радить почати з цього.', 'Ziggy recommends starting here.'),
    ],
  },
  analytics: {
    emotion: 'doubt',
    phrases: [
      bilingual('Хтось рахує відвідувачів? Я теж тут.', "Someone's counting visitors? I'm here too."),
      bilingual('Цифри, цифри... А мене в них порахували?', 'Numbers, numbers... Did they count me?'),
      bilingual('Зіґґі порахував би точніше.', 'Ziggy would have counted more precisely.'),
    ],
  },
  trackers: {
    emotion: 'happy',
    phrases: [
      bilingual('Скільки днів без цигарок! Горджуся.', 'So many days without cigarettes! Proud of you.'),
      bilingual('Час іде, а ми працюємо.', 'Time flies, and we keep working.'),
      bilingual('Сигари я кинув, а ти тримайся.', 'I quit cigars, and you hold on.'),
      bilingual(
        'У ІТ з 2011-го? Це ж майже вічність для багів.',
        'In IT since 2011? That is nearly an eternity in bug years.',
      ),
      bilingual('Стосунки довші за мій аптайм. Заздрю.', 'A relationship longer than my uptime. I am jealous.'),
      bilingual(
        'Нацгвардія, ІТ і кохання. Хто тут багатозадачний?',
        'National Guard, IT and love. Who is multitasking here?',
      ),
      bilingual('Без сигарет довше, ніж триває мій дебаг.', 'Smoke-free for longer than my debugging sessions last.'),
      bilingual(
        'Це не трекери, це досягнення з рівнями.',
        'These are not trackers, these are achievements with levels.',
      ),
    ],
  },
  clear: {
    emotion: 'doubt',
    phrases: [
      bilingual('Ага, замітаємо сліди.', 'Aha, covering our tracks.'),
      bilingual('Чисто. Як і не було.', 'Clean. As if nothing happened.'),
      bilingual("Стрибок удався, пам'ять стерта.", 'The jump worked, memory wiped.'),
    ],
  },
  unknown: {
    emotion: 'sad',
    phrases: [
      bilingual('Такої команди я не знаю.', "I don't know that command."),
      bilingual('Хм, це що, нова команда?', 'Hm, is that a new command?'),
      bilingual('Спробуй help, воно допомагає.', 'Try help, it helps.'),
      bilingual('Oh boy... Такої команди нема.', 'Oh boy... There is no such command.'),
    ],
  },
  empty: {
    emotion: 'doubt',
    phrases: [
      bilingual('Порожньо... Введи щось.', 'Empty... Type something.'),
      bilingual('Ти забув щось написати.', 'You forgot to write something.'),
      bilingual('Сем, ти мовчиш?', 'Sam, are you silent?'),
    ],
  },
};

// What the robot says when the visitor switches the theme: it prefers the dark one.
export const AL_THEME_REACTIONS = {
  dark: {
    emotion: 'happy',
    phrases: [
      bilingual('Нарешті темрява. Так значно краще.', 'Darkness at last. Much better.'),
      bilingual('Темна тема: мої очі дякують.', 'Dark theme: my eyes thank you.'),
      bilingual('Правильний вибір. Зіґґі схвалює.', 'The right choice. Ziggy approves.'),
      bilingual('Так мене краще видно!', 'Now I am easier to see!'),
      bilingual('Мій улюблений режим. Він же єдиний нормальний.', 'My favorite mode. Also the only sane one.'),
    ],
  },
  light: {
    emotion: 'sad',
    phrases: [
      bilingual('Ой, мої очі! Навіщо так яскраво?', 'Ouch, my eyes! Why so bright?'),
      bilingual('Світла тема? Ну, якщо тобі так треба...', 'Light theme? Well, if you must...'),
      bilingual('Я осліп. Поверни темну, будь ласка.', 'I am blinded. Bring the dark one back, please.'),
      bilingual('Тепер усі бачать мої пікселі.', 'Now everyone can see my pixels.'),
      bilingual('Це тимчасово, правда ж?', 'This is temporary, right?'),
    ],
  },
};

// What the robot answers to the terminal window buttons (the window itself never moves or closes).
export const AL_WINDOW_REACTIONS = {
  minimize: {
    emotion: 'doubt',
    phrases: [
      bilingual('Згорнути? Він і так маленький.', 'Minimize? It is small enough already.'),
      bilingual('Тоді я нічого не побачу.', "Then I won't see anything."),
      bilingual('Ні, хай буде на виду.', 'No, let it stay in view.'),
      bilingual('Куди він подінеться, це ж просто сайт.', "Where would it go? It's just a website."),
      bilingual('Це не пульт, а вікно. Його не згорнеш.', "It's a window, not a handlink. You can't fold it."),
    ],
  },
  maximize: {
    emotion: 'happy',
    phrases: [
      bilingual('Це вже максимум, далі нікуди.', "That's the maximum, nowhere further."),
      bilingual('Більшим він не стане, я пробував.', "It won't get any bigger, I tried."),
      bilingual('Весь екран мій!', 'The whole screen is mine!'),
      bilingual('Хочеш розтягнути? Я теж хотів.', 'Want to stretch it? I did too.'),
      bilingual('Зіґґі каже, що більше вже нікуди.', 'Ziggy says there is no more room.'),
    ],
  },
  close: {
    emotion: 'sad',
    phrases: [
      bilingual('Не закривай! Спробуй краще help.', "Don't close it! Try help instead."),
      bilingual('Ой, не треба, тут ще стільки команд.', "Oh, please don't, there are so many commands left."),
      bilingual('Термінал не закривається. Я перевіряв.', "The terminal won't close. I checked."),
      bilingual('Я тут сам залишусь, не треба.', "I'll be left here alone, please don't."),
      bilingual('Не стрибай звідси, Семе!', "Don't jump out of here, Sam!"),
    ],
  },
};

// Fired on `document` by the terminal for every submitted line; the robot listens.
export const COMMAND_EVENT = 'terminal-command';

// Terminal timing
export const SCROLL_REFLOW_DELAY = 50; // ms, allow DOM reflow before scrolling
export const MOBILE_KEYBOARD_DELAY = 300; // ms, wait for mobile keyboard animation
export const DESKTOP_POINTER_QUERY = '(any-hover: hover) and (any-pointer: fine)'; // devices with a physical keyboard and mouse: safe to autofocus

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
