// Pure StackChan logic (no DOM): facial parameters per emotion, head pose from pointer offset, phrase picking.
// The emotion set mirrors m5stack-avatar: neutral, happy, angry, sad, doubt, sleepy.

import { STACKCHAN_MAX_PAN_X, STACKCHAN_MAX_PAN_Y, STACKCHAN_MAX_TILT_DEG } from './config.js';

/**
 * @typedef {object} Face
 * @property {number} eyeL - Left eye openness, 0 (closed) to 1 (wide open).
 * @property {number} eyeR - Right eye openness.
 * @property {number|null} browL - Left eyebrow rotation in degrees, or null to hide the brows.
 * @property {number|null} browR - Right eyebrow rotation in degrees.
 * @property {string} mouth - SVG path data for the mouth (200x200 viewBox).
 */

/** @typedef {'neutral'|'happy'|'angry'|'sad'|'doubt'|'sleepy'} Emotion */

/** @type {Record<Emotion, Face>} */
export const FACES = {
  neutral: { eyeL: 1, eyeR: 1, browL: null, browR: null, mouth: 'M86 126 H114' },
  happy: { eyeL: 0.45, eyeR: 0.45, browL: null, browR: null, mouth: 'M82 120 Q100 142 118 120' },
  angry: { eyeL: 0.8, eyeR: 0.8, browL: 20, browR: -20, mouth: 'M86 128 H114' },
  sad: { eyeL: 0.8, eyeR: 0.8, browL: -18, browR: 18, mouth: 'M84 130 Q100 116 116 130' },
  doubt: { eyeL: 0.55, eyeR: 1, browL: -8, browR: 10, mouth: 'M84 128 L116 120' },
  sleepy: { eyeL: 0.12, eyeR: 0.12, browL: null, browR: null, mouth: 'M92 126 Q100 130 108 126' },
};

/**
 * Looks up a face, falling back to neutral for unknown names.
 * @param {string} name
 * @returns {Face} The face parameters.
 */
export const faceFor = (name) => FACES[/** @type {Emotion} */ (name)] ?? FACES.neutral;

/**
 * @param {number} value
 * @param {number} limit
 * @returns {number} `value` clamped to [-limit, limit].
 */
const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));

/**
 * Computes how the head tilts and the face shifts to look at a point.
 * @param {number} dx - Pointer X minus the head's center X, in px.
 * @param {number} dy - Pointer Y minus the head's center Y, in px.
 * @param {number} halfWidth - Distance over which the head reaches its maximum turn (px).
 * @param {number} halfHeight - Same, vertically.
 * @returns {{ tilt: number, panX: number, panY: number }} Rotation in degrees and face offsets in SVG units.
 */
export const headPose = (dx, dy, halfWidth, halfHeight) => {
  const x = clamp(dx / halfWidth, 1);
  const y = clamp(dy / halfHeight, 1);
  return { tilt: x * STACKCHAN_MAX_TILT_DEG, panX: x * STACKCHAN_MAX_PAN_X, panY: y * STACKCHAN_MAX_PAN_Y };
};

/**
 * Picks a phrase that differs from the previous one (when there is a choice).
 * @param {string[]} phrases
 * @param {string|null} previous
 * @param {() => number} [random] - Returns a number in [0, 1); injectable for tests.
 * @returns {string} The chosen phrase ('' if the list is empty).
 */
export const pickPhrase = (phrases, previous, random = Math.random) => {
  const options = phrases.length > 1 ? phrases.filter((phrase) => phrase !== previous) : phrases;
  return options[Math.floor(random() * options.length)] ?? '';
};
