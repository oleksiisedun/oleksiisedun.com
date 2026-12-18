import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderIcon } from '../scripts/lib/emblems.mjs';

describe('renderIcon', () => {
  it('escapes a plain emoji', () => {
    assert.equal(renderIcon('🤖'), '🤖');
    assert.equal(renderIcon('<b>'), '&#60;b&#62;');
  });

  it('renders an emblem for svg:<name>', () => {
    assert.match(renderIcon('svg:drone'), /^<svg class="emblem" /);
  });

  it('fails loudly on an unknown emblem', () => {
    assert.throws(() => renderIcon('svg:nope'), /Unknown emblem "nope"/);
  });
});
