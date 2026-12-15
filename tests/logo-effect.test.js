import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { shuffleLetters } from '../src/js/logo-effect.js';

describe('shuffleLetters', () => {
  it('keeps the same letters, length and space positions', () => {
    const text = 'ab cdef g';
    for (const r of [0, 0.3, 0.7, 0.99]) {
      const out = shuffleLetters(text, () => r);
      assert.equal(out.length, text.length);
      assert.deepEqual(
        [...out].map((c) => c === ' '),
        [...text].map((c) => c === ' '),
      );
      assert.equal([...out].sort().join(''), [...text].sort().join(''));
    }
  });

  it('actually reorders the letters for a typical random source', () => {
    assert.notEqual(
      shuffleLetters('oleksiisedun', () => 0),
      'oleksiisedun',
    );
  });

  it('handles the empty string', () => {
    assert.equal(shuffleLetters(''), '');
  });
});
