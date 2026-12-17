// Markup of StackChan's CSS 3D model: flat `<i>` faces placed in a `preserve-3d` scene (see css/stackchan.css).
// Units are the old 200x200 SVG units (`--u` in CSS); the origin is the center of that square, x is right,
// y is down and z points at the viewer. The proportions follow the real robot (M5Stack StackChan).

import {
  EYE_RADIUS,
  EYES,
  faceShade,
  lidPoints,
  MOUTH,
  prismFaces,
  SCREEN,
  SCREEN_REMAP,
} from './stackchan-emotions.js';

// Measured on the real model (m5stack/StackChan, app/assets/stack_chan_model.glb): the head is 54 x 54 x 61.5 mm
// and one millimeter is 2.667 units. The head is built from thin rounded slices, so it is solid from any angle.
const HEAD = { width: 144, height: 144, depth: 164, slice: 4, radius: 13 };
const REAR_CHAMFER = { depth: 24, height: 24 }; // the lower back edge is cut at an angle
const SEAM_FROM_FRONT = 40; // the CoreS3 module ends here; the rest is the robot body
const PIVOT_Y = 50; // the nod axis: the bottom of the head, over the neck
const NECK = { radius: 61.5, top: 44, bottom: 63, flat: 51 };
const RING = { radius: 62, top: 63, bottom: 69 };
const PLATE = { halfWidth: 64, halfDepth: 74.5, top: 69, bottom: 94, notch: 7, notchDepth: 20, chamfer: 18 };
const SEGMENTS = 24;
const OVERLAP = 0.4; // faces of a prism are a bit wider than needed so no crack shows between them

/**
 * @param {number} value - A length in SVG units.
 * @returns {string} A CSS length scaled with the robot.
 */
const u = (value) => `calc(${value} * var(--u))`;

/**
 * One flat, lit face of the model, centered at (x, y, z) and then turned.
 * @param {string} part - Which material it is (a `sc-p-<part>` class gives its color).
 * @param {number} width
 * @param {number} height
 * @param {[number, number, number]} position - Center of the face.
 * @param {{ rx?: number, ry?: number, inner?: string, extra?: string }} [options] - Rotations in degrees
 *   (`rotateX(rx) rotateY(ry)`), markup inside the face, and an extra class.
 * @returns {string} HTML of the face.
 */
const face = (part, width, height, [x, y, z], { rx = 0, ry = 0, inner = '', extra = '' } = {}) => {
  const move = `translate3d(${u(x)}, ${u(y)}, ${u(z)})`;
  const style = `--w:${width};--h:${height};--shade:${faceShade(rx, ry).toFixed(1)};transform:${move} rotateX(${rx}deg) rotateY(${ry}deg)`;
  return `<i class="sc-poly sc-p-${part}${extra && ` ${extra}`}" style="${style}">${inner}</i>`;
};

/**
 * A cylinder made of flat faces around the vertical axis.
 * @param {string} part
 * @param {number} radius
 * @param {number} top - Y of the upper edge.
 * @param {number} bottom - Y of the lower edge.
 * @param {(angle: number) => boolean} [skip] - Faces to leave out (given their rotateY angle).
 * @returns {string} HTML of the faces.
 */
const prism = (part, radius, top, bottom, skip = () => false) =>
  prismFaces(radius, SEGMENTS)
    .filter(({ angle }) => !skip(angle))
    .map(({ angle, width, apothem }) => {
      const turn = (angle * Math.PI) / 180;
      const position = /** @type {[number, number, number]} */ ([
        apothem * Math.sin(turn),
        (top + bottom) / 2,
        apothem * Math.cos(turn),
      ]);
      return face(part, width + OVERLAP, bottom - top, position, { ry: angle });
    })
    .join('');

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

/**
 * The front of the head as flat art: the glass, the CoreS3 screen with the face, the camera and the sensors.
 * It covers exactly the front face of the head box (viewBox x 28..172, y 22..166).
 * @returns {string} SVG markup.
 */
const frontMarkup = () => `<svg class="sc" viewBox="28 22 144 144" role="img" aria-label="Синапс">
<rect class="sc-glass" x="32" y="26" width="136" height="134" rx="12"/>
<rect class="sc-screen" x="${SCREEN.x}" y="${SCREEN.y}" width="${SCREEN.width}" height="${SCREEN.height}" rx="6"/>
<g transform="${SCREEN_REMAP}">
<polygon class="sc-glare" points="52,59 94,59 60,129 52,129"/>
</g>
<circle class="sc-lens" cx="100" cy="150" r="4"/>
<circle class="sc-sensor" cx="62.6" cy="148" r="1"/>
<circle class="sc-sensor" cx="117.5" cy="148" r="1"/>
<circle class="sc-sensor" cx="124" cy="148" r="1"/>
<circle class="sc-sensor" cx="137.4" cy="148" r="1"/>
<g class="sc-face">
${EYES.map(eyeMarkup).join('\n')}
<path class="sc-blush" transform="${SCREEN_REMAP}" d="M54.5 99 l2.4 -5.7 M58.6 99 l2.4 -5.7 M62.6 99 l2.4 -5.7 M134.9 99 l2.4 -5.7 M139 99 l2.4 -5.7 M143.1 99 l2.4 -5.7"/>
<rect class="sc-mouth" x="${MOUTH.cx - MOUTH.width / 2}" y="${MOUTH.cy - MOUTH.height / 2}" width="${MOUTH.width}" height="${MOUTH.height}"/>
</g>
</svg>`;

/**
 * The head: the front face (the screen) and a stack of thin rounded slices behind it, so every edge is round
 * and the side is solid. The lower back edge is chamfered, the seam of the CoreS3 module is a darker slice,
 * and the left side has the three microphone holes and the power button. Positioned around the nod axis (the
 * group is moved to the axis in CSS), so the top of the head is at y = -height.
 * @returns {string} HTML of the faces.
 */
const headMarkup = () => {
  const { width, height, depth, slice } = HEAD;
  const front = depth / 2;
  const count = Math.round(depth / slice);
  const slices = Array.from({ length: count }, (_, k) => {
    const z = front - (k + 1) * slice;
    const fromBack = z + front;
    const cut = fromBack < REAR_CHAMFER.depth ? REAR_CHAMFER.height * (1 - fromBack / REAR_CHAMFER.depth) : 0;
    const sliceHeight = height - cut;
    const seam = Math.round(SEAM_FROM_FRONT / slice) === k + 1 ? 'sc-seam' : '';
    return face('head-slice', width, sliceHeight, [0, -height + sliceHeight / 2, z], { extra: seam });
  });
  const left = -width / 2 - 0.3;
  const holes = [-35.4, -13, 9].map((z) => face('hole', 13.5, 13.5, [left, -117.6, z], { ry: -90, extra: 'sc-round' }));
  const button = face('hole', 23, 17, [left, -106.5, 60.8], { ry: -90, extra: 'sc-button' });
  return [
    ...slices,
    face('head', width, height, [0, -height / 2, front], { inner: frontMarkup(), extra: 'sc-head-front' }),
    ...holes,
    button,
  ].join('');
};

/**
 * The neck: a cylinder with a flat, recessed panel cut into its front, turning with the head.
 * @returns {string} HTML of its faces.
 */
const neckMarkup = () => {
  const { radius, top, bottom, flat: flatHalf } = NECK;
  const flatDepth = Math.sqrt(radius ** 2 - flatHalf ** 2);
  const flatAngle = (Math.asin(flatHalf / radius) * 180) / Math.PI;
  return (
    prism('neck', radius, top, bottom, (angle) => Math.abs(angle) < flatAngle) +
    face('neck-flat', flatHalf * 2, bottom - top, [0, (top + bottom) / 2, flatDepth])
  );
};

/**
 * The turntable ring the neck turns on, with the small seam in its front.
 * @returns {string} HTML of its faces.
 */
const ringMarkup = () => {
  const { radius, top, bottom } = RING;
  const front = radius * Math.cos(Math.PI / SEGMENTS) + 0.2;
  const middle = top + 3;
  return (
    prism('ring', radius, top, bottom) +
    face('ring-top', radius * 2, radius * 2, [0, top, 0], { rx: 90, extra: 'sc-round' }) +
    face('slot-tab', 11, 4, [0, middle, front]) +
    face('slot', 1.4, 5, [-6, middle, front]) +
    face('slot', 1.4, 5, [6, middle, front])
  );
};

/**
 * One foot of the plate: a box with its outer front corner cut off at 45 degrees.
 * @param {1|-1} side - -1 for the left foot, 1 for the right one.
 * @returns {string} HTML of its faces.
 */
const footMarkup = (side) => {
  const { halfWidth, halfDepth, top, bottom, notch, chamfer } = PLATE;
  const height = bottom - top;
  const middleY = (top + bottom) / 2;
  const inner = side * notch;
  const outer = side * halfWidth;
  const cut = chamfer;
  const frontWidth = halfWidth - notch - cut;
  const sideDepth = 2 * halfDepth - cut;
  const clip = side < 0 ? 'sc-chamfer-left' : 'sc-chamfer-right';
  return [
    face('plate-top', halfWidth - notch, 2 * halfDepth, [(inner + outer) / 2, top, 0], { rx: 90, extra: clip }),
    face('plate', frontWidth, height, [side * (notch + frontWidth / 2), middleY, halfDepth]),
    face('plate', cut * Math.SQRT2, height, [outer - side * (cut / 2), middleY, halfDepth - cut / 2], {
      ry: side * 45,
    }),
    face('plate', sideDepth, height, [outer, middleY, -cut / 2], { ry: side * 90 }),
    face('plate', 2 * halfDepth, height, [inner, middleY, 0], { ry: -side * 90 }),
  ].join('');
};

/**
 * The flat plate: two feet joined by a bridge at the back, leaving a notch in the front.
 * @returns {string} HTML of its faces.
 */
const plateMarkup = () => {
  const { halfDepth, top, bottom, notch, notchDepth } = PLATE;
  const bridgeDepth = 2 * halfDepth - notchDepth;
  return (
    footMarkup(-1) +
    footMarkup(1) +
    face('plate-top', 2 * notch, bridgeDepth, [0, top, -halfDepth + bridgeDepth / 2], { rx: 90 }) +
    face('plate', 2 * notch, bottom - top, [0, (top + bottom) / 2, halfDepth - notchDepth])
  );
};

/**
 * The whole model. `.sc-yaw` turns about the vertical axis through the ring; `.sc-pitch` nods about the
 * bottom of the head; `.sc-breathe` is the idle motion. Poses come from the `--sc-yaw` and `--sc-pitch` custom
 * properties on the host.
 * @returns {string} HTML for the host element.
 */
export const modelMarkup = () => `<div class="sc-stage"><div class="sc-scene">
${plateMarkup()}
${ringMarkup()}
<div class="sc-yaw">
${neckMarkup()}
<div class="sc-pitch" style="--pivot:${PIVOT_Y}"><div class="sc-breathe">${headMarkup()}</div></div>
</div>
</div></div>`;
