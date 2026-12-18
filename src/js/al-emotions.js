// Pure Al logic (no DOM): face per emotion, face geometry, head pose from pointer offset, phrase picking.
// The emotion set and the face itself mirror m5stack-avatar (MIT, https://github.com/stack-chan/m5stack-avatar).

import { AL_MAX_PAN_X, AL_MAX_PAN_Y, AL_MAX_PITCH_DEG, AL_MAX_YAW_DEG } from './config.js';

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

// The library draws on a 320x240 screen (Face.cpp, Eye.cpp, Mouth.cpp). Here that screen is the 111x84
// rectangle at (44.5, 52) of the 200x200 design grid (measured on the real model), so every value is
// `origin + pixels * 0.347`.
export const SCREEN = { x: 44.5, y: 52, width: 111, height: 84 };
export const EYE_RADIUS = 2.8;
/** Screen-left and screen-right eye centers; `inner` is the direction toward the nose. */
export const EYES = [
  { side: 'l', cx: 75.8, cy: 84.2, inner: 1 },
  { side: 'r', cx: 124.4, cy: 85.3, inner: -1 },
];
/** The closed mouth is wide and thin; talking makes it narrower and taller. */
export const MOUTH = { cx: 101, cy: 103.3, width: 31.2, height: 1.4 };
/** Maps what was drawn for the earlier, smaller screen (glare, blush) onto this one. */
export const SCREEN_REMAP = 'translate(-6.74 -6.71) scale(1.0674)';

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
    yaw: x * AL_MAX_YAW_DEG,
    pitch: y * AL_MAX_PITCH_DEG,
    panX: x * AL_MAX_PAN_X,
    panY: y * AL_MAX_PAN_Y,
  };
};

/**
 * @param {number} degrees
 * @returns {number} The angle in radians.
 */
const toRadians = (degrees) => (degrees * Math.PI) / 180;

// Direction toward the light (x right, y down, z toward the viewer): upper left, in front.
const LIGHT = [-0.43, -0.77, 0.48];
const AMBIENT = 0.35;
const MAX_SHADE = 45; // percent of black mixed into a face that gets no light

/**
 * How dark a flat face of the 3D model is, from where it points. `transform: rotateX(rx) rotateY(ry)` turns a
 * face whose normal starts out as (0, 0, 1); the light is fixed to the model, so the shading never changes.
 * @param {number} rxDeg - rotateX of the face, in degrees.
 * @param {number} ryDeg - rotateY of the face, in degrees.
 * @returns {number} Percent of black to mix into the face color (0 = fully lit).
 */
export const faceShade = (rxDeg, ryDeg) => {
  const rx = toRadians(rxDeg);
  const ry = toRadians(ryDeg);
  const x = Math.sin(ry);
  const z = Math.cos(ry);
  const normal = [x, -z * Math.sin(rx), z * Math.cos(rx)];
  const lit = Math.max(0, normal[0] * LIGHT[0] + normal[1] * LIGHT[1] + normal[2] * LIGHT[2]);
  return MAX_SHADE * (1 - Math.min(1, AMBIENT + (1 - AMBIENT) * lit));
};

/**
 * The flat faces that approximate a cylinder (the neck and the turntable ring).
 * @param {number} radius - Cylinder radius.
 * @param {number} segments - Number of faces around it.
 * @returns {{ angle: number, width: number, apothem: number }[]} Each face: its rotateY angle in degrees
 *   (0 = facing the viewer), its width and its distance from the axis.
 */
export const prismFaces = (radius, segments) => {
  const step = 360 / segments;
  const width = 2 * radius * Math.sin(Math.PI / segments);
  const apothem = radius * Math.cos(Math.PI / segments);
  return Array.from({ length: segments }, (_, k) => {
    const turn = k * step;
    return { angle: turn > 180 ? turn - 360 : turn, width, apothem };
  });
};

/**
 * Picks a phrase that differs from the previous one (when there is a choice).
 * @template T
 * @param {T[]} phrases
 * @param {T|null} previous
 * @param {() => number} [random] - Returns a number in [0, 1); injectable for tests.
 * @returns {T|''} The chosen phrase ('' if the list is empty).
 */
export const pickPhrase = (phrases, previous, random = Math.random) => {
  const options = phrases.length > 1 ? phrases.filter((phrase) => phrase !== previous) : phrases;
  return options[Math.floor(random() * options.length)] ?? '';
};

/**
 * Chooses the language a bilingual phrase is said in.
 * @param {string|{ uk: string, en: string }} phrase - A plain string is said as is.
 * @param {() => number} [random] - Returns a number in [0, 1); injectable for tests.
 * @returns {string} The text to show.
 */
export const localize = (phrase, random = Math.random) =>
  typeof phrase === 'string' ? phrase : random() < 0.5 ? phrase.uk : phrase.en;
