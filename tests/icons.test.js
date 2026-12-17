import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { SCREEN } from '../src/js/stackchan-emotions.js';

describe('icon.svg', () => {
  it('draws the screen with the same proportions as the robot', () => {
    const svg = readFileSync(new URL('../src/icons/icon.svg', import.meta.url), 'utf8');
    const match = svg.match(/<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)" height="([\d.]+)" rx="6" fill="#151515"/);
    assert.ok(match, 'the screen rect is missing');
    const [x, width, height] = match.slice(1).map(Number);
    assert.equal(x, SCREEN.x);
    assert.equal(width, SCREEN.width);
    assert.equal(height, SCREEN.height);
  });
});
