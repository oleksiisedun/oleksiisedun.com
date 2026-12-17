// Pure StackChan logic (no DOM): face per emotion, face geometry, head pose from pointer offset, phrase picking.
// The emotion set and the face itself mirror m5stack-avatar (MIT, https://github.com/stack-chan/m5stack-avatar).

import {
  STACKCHAN_HEAD_DEPTH,
  STACKCHAN_MAX_PAN_X,
  STACKCHAN_MAX_PAN_Y,
  STACKCHAN_MAX_PITCH_DEG,
  STACKCHAN_MAX_YAW_DEG,
} from './config.js';

/** @typedef {'round'|'happy'|'sleepy'|'angry'|'sad'} EyeShape */

/**
 * @typedef {object} Face
 * @property {EyeShape} eye - Which part of the round eye is cut away.
 * @property {boolean} blush - Whether the cheeks are blushing.
 */

/** @typedef {'neutral'|'happy'|'angry'|'sad'|'doubt'|'sleepy'} Emotion */

/** @type {Record<Emotion, Face>} */
export const FACES = {
  neutral: { eye: 'round', blush: false },
  happy: { eye: 'happy', blush: true },
  angry: { eye: 'angry', blush: false },
  sad: { eye: 'sad', blush: false },
  doubt: { eye: 'round', blush: false },
  sleepy: { eye: 'sleepy', blush: false },
};

// The library draws on a 320x240 screen (Face.cpp, Eye.cpp, Mouth.cpp). Here that screen is the 104x78
// rectangle at (48, 55) of the 200x200 viewBox, so every value is `origin + pixels * 0.325`.
export const SCREEN = { x: 48, y: 55, width: 104, height: 78 };
export const EYE_RADIUS = 2.6;
/** Screen-left and screen-right eye centers; `inner` is the direction toward the nose. */
export const EYES = [
  { side: 'l', cx: 77.3, cy: 85.2, inner: 1 },
  { side: 'r', cx: 122.8, cy: 86.2, inner: -1 },
];
/** The closed mouth is wide and thin; talking makes it narrower and taller. */
export const MOUTH = { cx: 101, cy: 103.1, width: 29.3, height: 1.3 };

/**
 * The background-colored triangle that slants the top of an angry (inner corner) or sad (outer corner) eye.
 * @param {number} cx - Eye center X.
 * @param {number} cy - Eye center Y.
 * @param {number} corner - 1 to cut the right-hand corner, -1 the left-hand one.
 * @returns {string} SVG polygon points; slightly oversized so no antialiased rim of the eye shows.
 */
export const lidPoints = (cx, cy, corner) => {
  const reach = EYE_RADIUS + 0.4;
  return `${cx - reach},${cy - reach} ${cx + reach},${cy - reach} ${cx + corner * reach},${cy}`;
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
 * Computes how the head turns, nods and the face shifts to look at a point.
 * @param {number} dx - Pointer X minus the head's center X, in px.
 * @param {number} dy - Pointer Y minus the head's center Y, in px.
 * @param {number} halfWidth - Distance over which the head reaches its maximum turn (px).
 * @param {number} halfHeight - Same, vertically.
 * @returns {{ yaw: number, pitch: number, panX: number, panY: number }} Turn (right is positive) and nod
 *   (down is positive) in degrees, and face offsets in SVG units.
 */
export const headPose = (dx, dy, halfWidth, halfHeight) => {
  const x = clamp(dx / halfWidth, 1);
  const y = clamp(dy / halfHeight, 1);
  return {
    yaw: x * STACKCHAN_MAX_YAW_DEG,
    pitch: y * STACKCHAN_MAX_PITCH_DEG,
    panX: x * STACKCHAN_MAX_PAN_X,
    panY: y * STACKCHAN_MAX_PAN_Y,
  };
};

const HEAD_CENTER_X = 100;
const HEAD_HALF_WIDTH = 72;
export const NECK_RADIUS = 57;
/**
 * @param {number} degrees
 * @returns {number} The angle in radians.
 */
const toRadians = (degrees) => (degrees * Math.PI) / 180;

/**
 * Projects the head box turned by `yaw` and nodded by `pitch` onto the front view (orthographic): the front
 * face narrows and slides, the side it turns away from shows as a strip, and a nod down shows the top.
 * @param {number} yaw - Degrees; positive turns the face to the viewer's right.
 * @param {number} pitch - Degrees; positive nods down.
 * @returns {{ shiftX: number, scaleX: number, scaleY: number, sideX: number, sideWidth: number,
 *   topHeight: number, neckShift: number }} Transforms for the front face (`shiftX`, `scaleX`, `scaleY`), the
 *   side strip (`sideX`, `sideWidth`; 0 when facing front), the top strip height (in front-face units) and the
 *   shift of the neck's flat panel as it turns with the head.
 */
export const headGeometry = (yaw, pitch) => {
  const sin = Math.sin(toRadians(yaw));
  const cos = Math.cos(toRadians(yaw));
  const sinPitch = Math.sin(toRadians(pitch));
  const cosPitch = Math.cos(toRadians(pitch));
  const sideWidth = STACKCHAN_HEAD_DEPTH * Math.abs(sin);
  const outer = HEAD_CENTER_X + Math.sign(-sin) * (HEAD_HALF_WIDTH * cos + sideWidth / 2);
  return {
    shiftX: (STACKCHAN_HEAD_DEPTH / 2) * sin,
    scaleX: cos,
    scaleY: cosPitch,
    sideX: sin >= 0 ? outer : outer - sideWidth,
    sideWidth,
    topHeight: pitch > 0 ? (STACKCHAN_HEAD_DEPTH * sinPitch) / cosPitch : 0,
    neckShift: NECK_RADIUS * sin,
  };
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
