import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { STACKCHAN_MAX_PAN_X, STACKCHAN_MAX_TILT_DEG } from '../src/js/config.js';
import { FACES, faceFor, headPose, pickPhrase } from '../src/js/stackchan-emotions.js';

describe('faceFor', () => {
  it('defines the six m5stack-avatar emotions with valid parameters', () => {
    assert.deepEqual(Object.keys(FACES).sort(), ['angry', 'doubt', 'happy', 'neutral', 'sad', 'sleepy']);
    for (const face of Object.values(FACES)) {
      assert.ok(face.eyeL >= 0 && face.eyeL <= 1 && face.eyeR >= 0 && face.eyeR <= 1);
      assert.match(face.mouth, /^M/);
    }
  });

  it('falls back to neutral for unknown names', () => {
    assert.equal(faceFor('bored'), FACES.neutral);
  });

  it('mirrors the eyebrows for angry vs sad', () => {
    assert.equal(FACES.angry.browL, -FACES.angry.browR);
    assert.equal(Math.sign(FACES.angry.browL), -Math.sign(FACES.sad.browL));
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
