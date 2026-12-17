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
import { EYE_RADIUS, EYES, faceFor, headPose, lidPoints, MOUTH, pickPhrase, SCREEN } from './stackchan-emotions.js';

/**
 * One eye: the round dot, the screen-colored cuts that shape each emotion, and the closed-eye bar.
 * @param {(typeof EYES)[number]} eye
 * @returns {string} SVG markup.
 */
const eyeMarkup = ({ side, cx, cy, inner }) => {
  const r = EYE_RADIUS;
  const left = cx - r - 0.4;
  return `<g class="sc-eye sc-eye-${side}">
<circle class="sc-ball" cx="${cx}" cy="${cy}" r="${r}"/>
<g class="sc-cut sc-cut-happy">
<circle cx="${cx}" cy="${cy}" r="${r / 1.5}"/>
<rect x="${left}" y="${cy}" width="${r * 2 + 1.6}" height="${r + 0.8}"/>
</g>
<rect class="sc-cut sc-cut-sleepy" x="${left}" y="${cy - r - 0.4}" width="${r * 2 + 1.6}" height="${r + 1.2}"/>
<polygon class="sc-cut sc-cut-angry" points="${lidPoints(cx, cy, inner)}"/>
<polygon class="sc-cut sc-cut-sad" points="${lidPoints(cx, cy, -inner)}"/>
<rect class="sc-eye-closed" x="${cx - r}" y="${cy - 0.8}" width="${r * 2}" height="1.6"/>
</g>`;
};

const SVG = `<svg class="sc" viewBox="0 0 200 200" role="img" aria-label="Синапс">
<g class="sc-head">
<rect class="sc-neck" x="38" y="162" width="124" height="11"/>
<path class="sc-neck-panel" d="M49 166H151V168L147 172H53L49 168Z"/>
<rect class="sc-shell-shade" x="28" y="22" width="144" height="144" rx="20"/>
<rect class="sc-shell" x="28" y="22" width="144" height="140" rx="20"/>
<rect class="sc-glass" x="36" y="30" width="128" height="128" rx="12"/>
<rect class="sc-screen" x="${SCREEN.x}" y="${SCREEN.y}" width="${SCREEN.width}" height="${SCREEN.height}" rx="6"/>
<polygon class="sc-glare" points="52,59 94,59 60,129 52,129"/>
<circle class="sc-lens" cx="100" cy="146" r="3.4"/>
<circle class="sc-sensor" cx="69" cy="146" r="0.9"/>
<circle class="sc-sensor" cx="115" cy="146" r="0.9"/>
<circle class="sc-sensor" cx="121" cy="146" r="0.9"/>
<circle class="sc-sensor" cx="134" cy="146" r="0.9"/>
<g class="sc-face">
${EYES.map(eyeMarkup).join('\n')}
<path class="sc-blush" d="M54.5 99 l2.4 -5.7 M58.6 99 l2.4 -5.7 M62.6 99 l2.4 -5.7 M134.9 99 l2.4 -5.7 M139 99 l2.4 -5.7 M143.1 99 l2.4 -5.7"/>
<rect class="sc-mouth" x="${MOUTH.cx - MOUTH.width / 2}" y="${MOUTH.cy - MOUTH.height / 2}" width="${MOUTH.width}" height="${MOUTH.height}"/>
</g>
</g>
<g class="sc-body">
<rect class="sc-disc" x="41" y="176" width="118" height="10" rx="4"/>
<rect class="sc-disc-top" x="42" y="176.5" width="116" height="2.5" rx="1.25"/>
<rect class="sc-foot" x="35" y="183" width="130" height="17" rx="1.5"/>
<path class="sc-foot-end" d="M36.5 183H47V200H36.5Q35 200 35 198.5V184.5Q35 183 36.5 183ZM163.5 183H153V200H163.5Q165 200 165 198.5V184.5Q165 183 163.5 183Z"/>
<rect class="sc-foot-groove" x="94" y="183" width="12" height="17"/>
<rect class="sc-hub" x="96" y="171" width="8" height="29"/>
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
    this.reacting = false;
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
