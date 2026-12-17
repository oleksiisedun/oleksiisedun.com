import {
  STACKCHAN_BLINK_DURATION,
  STACKCHAN_BLINK_MAX_INTERVAL,
  STACKCHAN_BLINK_MIN_INTERVAL,
  STACKCHAN_BUBBLE_MS,
  STACKCHAN_IDLE_SLEEP_MS,
  STACKCHAN_PHRASES,
  STACKCHAN_TALK_SYLLABLE_MS,
  STACKCHAN_TALK_SYLLABLES,
} from './config.js';
import { faceFor, headPose, pickPhrase } from './stackchan-emotions.js';
import { modelMarkup } from './stackchan-model.js';

const SVG = `${modelMarkup()}
<div class="sc-bubble" role="status" aria-live="polite" hidden></div>`;

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

/**
 * A virtual StackChan robot (a CSS 3D model, built by `stackchan-model.js`): looks at the pointer, blinks, shows emotions, speaks, falls asleep.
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
    this.reacting = false;
    this.lastPhrase = null;
    this.timers = { blink: 0, idle: 0, bubble: 0 };

    host.innerHTML = SVG;
    /**
     * @param {string} selector
     * @returns {SVGElement} The matching part of the generated markup.
     */
    const part = (selector) => /** @type {SVGElement} */ (host.querySelector(selector));
    this.face = part('.sc-face');
    this.mouth = part('.sc-mouth');
    this.bubble = /** @type {HTMLElement} */ (host.querySelector('.sc-bubble'));

    this.setEmotion(this.restingEmotion);
    host.addEventListener('click', (event) => {
      if (/** @type {Element} */ (event.target).closest('.sc-bubble')) return;
      this.say(pickPhrase(STACKCHAN_PHRASES, this.lastPhrase));
    });
    if (!this.reduced) this.startLiving();
  }

  /**
   * Applies a face (eye shape, blush) for the named emotion.
   * @param {string} name - One of the emotions in `FACES`.
   * @returns {void}
   */
  setEmotion(name) {
    const face = faceFor(name);
    this.emotion = name;
    this.face.setAttribute('data-eye', face.eye);
    this.face.toggleAttribute('data-blush', face.blush);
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
    this.moveMouth();
    clearTimeout(this.timers.bubble);
    this.timers.bubble = window.setTimeout(() => {
      this.bubble.hidden = true;
      if (this.reacting) {
        this.reacting = false;
        if (!this.asleep) this.setEmotion(this.restingEmotion);
      }
    }, ms);
  }

  /**
   * Answers a visitor's action: shows the emotion for as long as the phrase is on screen.
   * @param {string} emotion - One of the emotions in `FACES`.
   * @param {string} text
   * @returns {void}
   */
  react(emotion, text) {
    if (this.asleep) this.wake();
    if (!this.locked) {
      this.reacting = true;
      this.setEmotion(emotion);
    }
    this.say(text);
  }

  /**
   * Flaps the mouth a few times, as the library does while speaking.
   * @returns {void}
   */
  moveMouth() {
    if (this.reduced) return;
    this.mouth.getAnimations().forEach((animation) => animation.cancel());
    this.mouth.animate([{ transform: 'none' }, { transform: 'scale(0.75, 7)' }, { transform: 'none' }], {
      duration: STACKCHAN_TALK_SYLLABLE_MS,
      iterations: STACKCHAN_TALK_SYLLABLES,
    });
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
    const { yaw, pitch, panX, panY } = headPose(
      clientX - (rect.left + rect.width / 2),
      clientY - (rect.top + rect.height / 2),
      window.innerWidth / 2,
      window.innerHeight / 2,
    );
    this.setPose(yaw, pitch);
    this.face.style.transform = `translate(${panX}px, ${panY}px)`;
  }

  /**
   * Turns and nods the head; the 3D model reads the angles from custom properties.
   * @param {number} yaw - Degrees; positive turns the face to the viewer's right.
   * @param {number} pitch - Degrees; positive nods down.
   * @returns {void}
   */
  setPose(yaw, pitch) {
    this.host.style.setProperty('--sc-yaw', String(yaw));
    this.host.style.setProperty('--sc-pitch', String(pitch));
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
        this.face.toggleAttribute('data-blink', true);
        setTimeout(() => this.face.removeAttribute('data-blink'), STACKCHAN_BLINK_DURATION);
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
    this.setPose(0, 0);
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
