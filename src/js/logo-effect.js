import { LOGO_HOVER_DELAY_MS, LOGO_SCRAMBLE_INTERVAL_MS, LOGO_SCRAMBLE_ITERATIONS } from './config.js';

/**
 * Shuffles the letters of a text among their positions (spaces stay where they are), like dead.md's logo.
 * @param {string} text
 * @param {() => number} [random] - Returns a number in [0, 1); injectable for tests.
 * @returns {string} A permutation of the characters with the same length.
 */
export const shuffleLetters = (text, random = Math.random) => {
  const letters = [...text].filter((char) => char.trim());
  for (let i = letters.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
  return [...text].map((char) => (char.trim() ? letters.pop() : char)).join('');
};

/**
 * When the pointer rests on the logo, scrambles the logo's letters for a moment and then settles back on the real text.
 * The link keeps an `aria-label`, so assistive tech always reads the real name.
 * @param {HTMLElement} link - The logo link (`data-logo`); hover is tracked on it while its `.logo-text` child is animated.
 * @returns {void}
 */
export const initLogoEffect = (link) => {
  const logo = link.querySelector('.logo-text');
  if (!logo || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const original = logo.textContent ?? '';
  let delay = 0;
  let timer = 0;

  /**
   * Stops the animation and shows the real text.
   * @returns {void}
   */
  const reset = () => {
    clearTimeout(delay);
    clearInterval(timer);
    logo.textContent = original;
  };

  /**
   * Runs one scramble animation, ending on the real text.
   * @returns {void}
   */
  const scramble = () => {
    let step = 0;
    timer = window.setInterval(() => {
      step++;
      if (step > LOGO_SCRAMBLE_ITERATIONS) reset();
      else logo.textContent = shuffleLetters(original);
    }, LOGO_SCRAMBLE_INTERVAL_MS);
  };

  link.addEventListener('pointerenter', () => {
    reset();
    delay = window.setTimeout(scramble, LOGO_HOVER_DELAY_MS);
  });
  link.addEventListener('pointerleave', reset);
};
