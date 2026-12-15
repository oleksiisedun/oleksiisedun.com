import {
  MATRIX_TRIPLE_TAP_WINDOW_MS,
  STACKCHAN_BLINK_DURATION,
  STACKCHAN_BLINK_MAX_INTERVAL,
  STACKCHAN_BLINK_MIN_INTERVAL,
  STACKCHAN_BUBBLE_MS,
  STACKCHAN_IDLE_SLEEP_MS,
  STACKCHAN_PHRASES,
} from './config.js';
import { onTripleTap } from './gestures.js';
import { openMatrixRain } from './matrix.js';
import { faceFor, headPose, pickPhrase } from './stackchan-emotions.js';

const SVG = `<svg class="sc" viewBox="0 0 200 200" role="img" aria-label="StackChan">
<rect class="sc-base" x="64" y="160" width="72" height="30" rx="8"/>
<g class="sc-head">
<rect class="sc-shell" x="20" y="30" width="160" height="136" rx="24"/>
<rect class="sc-screen" x="38" y="48" width="124" height="100" rx="14"/>
<g class="sc-face">
<g class="sc-eye sc-eye-l"><ellipse cx="74" cy="94" rx="10" ry="12"/></g>
<g class="sc-eye sc-eye-r"><ellipse cx="126" cy="94" rx="10" ry="12"/></g>
<line class="sc-brow sc-brow-l" x1="60" y1="70" x2="88" y2="70"/>
<line class="sc-brow sc-brow-r" x1="112" y1="70" x2="140" y2="70"/>
<path class="sc-mouth" d="M86 126 H114"/>
</g>
</g>
</svg>
<div class="sc-bubble" role="status" aria-live="polite" hidden></div>`;

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

/**
 * A virtual StackChan robot (SVG/CSS): looks at the pointer, blinks, shows emotions, speaks, falls asleep.
 * The markup is generated into the host element, which keeps its own `data-mood` as the resting emotion;
 * a host with `data-mood-locked` ignores reactions (used on the 404 page).
 */
export class StackChan {
  /**
   * Renders the robot into `host` and starts its behaviors.
   * @param {HTMLElement} host - Element that will contain the robot.
   */
  constructor(host) {
    this.host = host;
    this.reduced = matchMedia(REDUCED_MOTION).matches;
    this.locked = host.hasAttribute('data-mood-locked');
    this.restingEmotion = host.dataset.mood ?? 'neutral';
    this.asleep = false;
    this.lastPhrase = null;
    this.timers = { blink: 0, idle: 0, bubble: 0 };

    host.innerHTML = SVG;
    /**
     * @param {string} selector
     * @returns {SVGElement} The matching part of the generated SVG.
     */
    const part = (selector) => /** @type {SVGElement} */ (host.querySelector(selector));
    this.head = part('.sc-head');
    this.face = part('.sc-face');
    this.eyes = [part('.sc-eye-l'), part('.sc-eye-r')];
    this.brows = [part('.sc-brow-l'), part('.sc-brow-r')];
    this.mouth = part('.sc-mouth');
    this.bubble = /** @type {HTMLElement} */ (host.querySelector('.sc-bubble'));

    this.setEmotion(this.restingEmotion);
    onTripleTap(part('.sc'), openMatrixRain, MATRIX_TRIPLE_TAP_WINDOW_MS);
    host.addEventListener('click', () => this.say(pickPhrase(STACKCHAN_PHRASES, this.lastPhrase)));
    if (!this.reduced) this.startLiving();
  }

  /**
   * Applies a face (eye openness, brows, mouth) for the named emotion.
   * @param {string} name - One of the emotions in `FACES`.
   * @returns {void}
   */
  setEmotion(name) {
    const face = faceFor(name);
    this.emotion = name;
    [face.eyeL, face.eyeR].forEach((open, index) => {
      this.eyes[index].style.transform = `scaleY(${open})`;
    });
    [face.browL, face.browR].forEach((angle, index) => {
      this.brows[index].style.opacity = angle === null ? '0' : '1';
      this.brows[index].style.transform = `rotate(${angle ?? 0}deg)`;
    });
    this.mouth.setAttribute('d', face.mouth);
  }

  /**
   * Shows a speech bubble for a few seconds.
   * @param {string} text
   * @param {number} [ms] - How long the bubble stays.
   * @returns {void}
   */
  say(text, ms = STACKCHAN_BUBBLE_MS) {
    if (!text) return;
    this.lastPhrase = text;
    this.bubble.textContent = text;
    this.bubble.hidden = false;
    clearTimeout(this.timers.bubble);
    this.timers.bubble = window.setTimeout(() => {
      this.bubble.hidden = true;
    }, ms);
  }

  /**
   * Starts pointer tracking, blinking, link reactions and the idle-sleep timer.
   * @returns {void}
   */
  startLiving() {
    document.addEventListener('pointermove', (event) => {
      this.wake();
      this.lookAt(event.clientX, event.clientY);
    });
    document.addEventListener('keydown', () => this.wake());
    document.addEventListener('pointerdown', () => this.wake());
    if (!this.locked) {
      document.addEventListener('mouseover', (event) => {
        if (!this.asleep && /** @type {Element} */ (event.target).closest?.('a')) this.setEmotion('happy');
      });
      document.addEventListener('mouseout', (event) => {
        if (!this.asleep && /** @type {Element} */ (event.target).closest?.('a')) this.setEmotion(this.restingEmotion);
      });
    }
    this.scheduleBlink();
    this.resetIdleTimer();
  }

  /**
   * Turns the head and face toward a viewport point.
   * @param {number} clientX
   * @param {number} clientY
   * @returns {void}
   */
  lookAt(clientX, clientY) {
    if (this.asleep) return;
    const rect = this.host.getBoundingClientRect();
    const { tilt, panX, panY } = headPose(
      clientX - (rect.left + rect.width / 2),
      clientY - (rect.top + rect.height / 2),
      window.innerWidth / 2,
      window.innerHeight / 2,
    );
    this.head.style.transform = `rotate(${tilt}deg)`;
    this.face.style.transform = `translate(${panX}px, ${panY}px)`;
  }

  /**
   * Closes the eyes briefly, then schedules the next blink.
   * @returns {void}
   */
  scheduleBlink() {
    const wait =
      STACKCHAN_BLINK_MIN_INTERVAL + Math.random() * (STACKCHAN_BLINK_MAX_INTERVAL - STACKCHAN_BLINK_MIN_INTERVAL);
    this.timers.blink = window.setTimeout(() => {
      if (!this.asleep) {
        this.eyes.forEach((eye) => (eye.style.transform = 'scaleY(0.08)'));
        setTimeout(() => this.setEmotion(this.emotion), STACKCHAN_BLINK_DURATION);
      }
      this.scheduleBlink();
    }, wait);
  }

  /**
   * Restarts the countdown to sleep.
   * @returns {void}
   */
  resetIdleTimer() {
    clearTimeout(this.timers.idle);
    this.timers.idle = window.setTimeout(() => this.sleep(), STACKCHAN_IDLE_SLEEP_MS);
  }

  /**
   * Falls asleep: sleepy face, head straight.
   * @returns {void}
   */
  sleep() {
    if (this.locked) return;
    this.asleep = true;
    this.setEmotion('sleepy');
    this.head.style.transform = 'rotate(0deg)';
    this.face.style.transform = 'translate(0, 0)';
  }

  /**
   * Registers activity: wakes the robot if needed and restarts the idle countdown.
   * @returns {void}
   */
  wake() {
    if (this.asleep) {
      this.asleep = false;
      this.setEmotion(this.restingEmotion);
    }
    this.resetIdleTimer();
  }
}
