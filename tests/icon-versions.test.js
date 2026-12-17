import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { iconUrls, versionIconLinks } from '../scripts/lib/icon-versions.mjs';

test('icon URLs carry a content hash that changes with the file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'icons-'));
  mkdirSync(join(dir, 'icons'));
  writeFileSync(join(dir, 'icons/icon.svg'), '<svg/>');
  const before = iconUrls(dir)['/icons/icon.svg'];
  assert.match(before, /^\/icons\/icon\.svg\?v=[0-9a-f]{8}$/);
  writeFileSync(join(dir, 'icons/icon.svg'), '<svg></svg>');
  assert.notEqual(iconUrls(dir)['/icons/icon.svg'], before);
});

test('versionIconLinks rewrites quoted icon paths only', () => {
  const urls = { '/icons/a.png': '/icons/a.png?v=1' };
  assert.equal(
    versionIconLinks('<link href="/icons/a.png"> see /icons/a.png', urls),
    '<link href="/icons/a.png?v=1"> see /icons/a.png',
  );
});
