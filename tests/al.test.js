import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AL_GREETING,
  AL_PHRASES,
  AL_MAX_PAN_X,
  AL_COMMAND_REACTIONS,
  AL_MAX_PITCH_DEG,
  AL_MAX_YAW_DEG,
  AL_WINDOW_REACTIONS,
} from '../src/js/config.js';
import {
  EYE_RADIUS,
  FACES,
  faceFor,
  faceShade,
  headPose,
  lidPoints,
  localize,
  pickPhrase,
  prismFaces,
} from '../src/js/al-emotions.js';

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
    assert.deepEqual(headPose(0, 0, 500, 400), { yaw: 0, pitch: 0, panX: 0, panY: 0 });
  });

  it('turns and nods proportionally and clamps at the maximum', () => {
    assert.equal(headPose(250, 0, 500, 400).yaw, AL_MAX_YAW_DEG / 2);
    const far = headPose(-99999, 99999, 500, 400);
    assert.equal(far.yaw, -AL_MAX_YAW_DEG);
    assert.equal(far.pitch, AL_MAX_PITCH_DEG);
    assert.equal(far.panX, -AL_MAX_PAN_X);
    assert.ok(far.panY > 0);
  });
});

describe('faceShade', () => {
  it('lights the top and the front more than the right side and the bottom', () => {
    const top = faceShade(90, 0);
    const front = faceShade(0, 0);
    const left = faceShade(0, -90);
    const right = faceShade(0, 90);
    const bottom = faceShade(-90, 0);
    assert.ok(top < front && front < right);
    assert.ok(left < right);
    assert.ok(bottom >= right);
  });

  it('stays between fully lit and the darkest shade', () => {
    for (const rx of [-90, 0, 90]) {
      for (const ry of [-180, -90, 0, 90, 180]) {
        const shade = faceShade(rx, ry);
        assert.ok(shade >= 0 && shade <= 45, `${rx}/${ry} -> ${shade}`);
      }
    }
  });
});

describe('prismFaces', () => {
  it('splits a cylinder into equal faces that start at the front', () => {
    const faces = prismFaces(60, 24);
    assert.equal(faces.length, 24);
    assert.equal(faces[0].angle, 0);
    assert.ok(faces.every(({ angle }) => angle > -180 && angle <= 180));
    assert.ok(faces.every(({ width }) => Math.abs(width - faces[0].width) < 1e-9));
  });

  it('closes the ring: the faces touch at the corners of a polygon of that radius', () => {
    const [{ width, apothem }] = prismFaces(60, 24);
    assert.ok(Math.abs(Math.hypot(width / 2, apothem) - 60) < 1e-9);
  });
});

describe('localize', () => {
  it('says a bilingual phrase in one language, chosen by the random value', () => {
    const phrase = { uk: 'так', en: 'yes' };
    assert.equal(
      localize(phrase, () => 0.1),
      'так',
    );
    assert.equal(
      localize(phrase, () => 0.9),
      'yes',
    );
    assert.equal(localize('plain'), 'plain');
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
    const all = [...Object.values(AL_WINDOW_REACTIONS), ...Object.values(AL_COMMAND_REACTIONS)];
    for (const { emotion, phrases } of all) {
      assert.ok(Object.hasOwn(FACES, emotion), emotion);
      assert.ok(phrases.length > 0);
    }
  });

  it('are bilingual: a Ukrainian and an English text', () => {
    const all = [
      AL_GREETING,
      ...AL_PHRASES,
      ...[...Object.values(AL_WINDOW_REACTIONS), ...Object.values(AL_COMMAND_REACTIONS)].flatMap((r) => r.phrases),
    ];
    for (const phrase of all) assert.ok(phrase.uk && phrase.en && phrase.uk !== phrase.en, JSON.stringify(phrase));
  });
});
