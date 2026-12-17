import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  STACKCHAN_MAX_PAN_X,
  STACKCHAN_COMMAND_REACTIONS,
  STACKCHAN_MAX_TILT_DEG,
  STACKCHAN_WINDOW_REACTIONS,
} from '../src/js/config.js';
import { EYE_RADIUS, FACES, faceFor, headPose, lidPoints, pickPhrase } from '../src/js/stackchan-emotions.js';

describe('faceFor', () => {
  it('defines the six m5stack-avatar emotions with valid eye shapes', () => {
    assert.deepEqual(Object.keys(FACES).sort(), ['angry', 'doubt', 'happy', 'neutral', 'sad', 'sleepy']);
    for (const face of Object.values(FACES)) {
      assert.ok(['round', 'happy', 'sleepy', 'angry', 'sad'].includes(face.eye));
    }
  });

  it('falls back to neutral for unknown names', () => {
    assert.equal(faceFor('bored'), FACES.neutral);
  });

  it('blushes only when happy', () => {
    const blushing = Object.entries(FACES).filter(([, face]) => face.blush);
    assert.deepEqual(
      blushing.map(([name]) => name),
      ['happy'],
    );
  });
});

describe('lidPoints', () => {
  it('slants the top of the eye down to the chosen corner', () => {
    const [left, right] = [-1, 1].map((corner) => Number(lidPoints(100, 80, corner).split(' ')[2].split(',')[0]));
    assert.ok(left < 100 - EYE_RADIUS);
    assert.ok(right > 100 + EYE_RADIUS);
  });
});

describe('headPose', () => {
  it('is still when the pointer is at the head', () => {
    assert.deepEqual(headPose(0, 0, 500, 400), { tilt: 0, panX: 0, panY: 0 });
  });

  it('turns proportionally and clamps at the maximum', () => {
    assert.equal(headPose(250, 0, 500, 400).tilt, STACKCHAN_MAX_TILT_DEG / 2);
    const far = headPose(-99999, 99999, 500, 400);
    assert.equal(far.tilt, -STACKCHAN_MAX_TILT_DEG);
    assert.equal(far.panX, -STACKCHAN_MAX_PAN_X);
    assert.ok(far.panY > 0);
  });
});

describe('pickPhrase', () => {
  it('never repeats the previous phrase when there is a choice', () => {
    const phrases = ['a', 'b', 'c'];
    for (const r of [0, 0.34, 0.67, 0.99])
      assert.notEqual(
        pickPhrase(phrases, 'b', () => r),
        'b',
      );
  });

  it('handles a single phrase and an empty list', () => {
    assert.equal(pickPhrase(['only'], 'only'), 'only');
    assert.equal(pickPhrase([], null), '');
  });
});

describe('window button and command reactions', () => {
  it('use known emotions and have something to say', () => {
    const all = [...Object.values(STACKCHAN_WINDOW_REACTIONS), ...Object.values(STACKCHAN_COMMAND_REACTIONS)];
    for (const { emotion, phrases } of all) {
      assert.ok(Object.hasOwn(FACES, emotion), emotion);
      assert.ok(phrases.length > 0);
    }
  });
});
