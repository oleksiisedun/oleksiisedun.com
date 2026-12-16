import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  cacheNameFor,
  injectIntoServiceWorker,
  listShellFiles,
  writeServiceWorker,
} from '../scripts/lib/service-worker.mjs';
import { iconUrls, versionIconLinks } from '../scripts/lib/icon-versions.mjs';

const TEMPLATE = readFileSync(new URL('../src/sw.js', import.meta.url), 'utf8');

/**
 * Creates a small built-site fixture with a copy of the sw.js template.
 * @returns {string} Site root.
 */
const makeSite = () => {
  const dir = mkdtempSync(join(tmpdir(), 'sw-site-'));
  for (const sub of ['css', 'js/deep', 'notes/ai']) mkdirSync(join(dir, sub), { recursive: true });
  writeFileSync(join(dir, 'css/site.css'), 'a{}');
  writeFileSync(join(dir, 'js/site.js'), '1');
  writeFileSync(join(dir, 'js/deep/x.js'), '2');
  writeFileSync(join(dir, 'manifest.json'), '{}');
  writeFileSync(join(dir, 'notes/ai/page.html'), 'not shell');
  writeFileSync(join(dir, 'sw.js'), TEMPLATE);
  return dir;
};

test('listShellFiles covers shell directories recursively and skips pages', () => {
  assert.deepEqual(listShellFiles(makeSite()), [
    '/',
    '/css/site.css',
    '/js/deep/x.js',
    '/js/site.js',
    '/manifest.json',
  ]);
});

test('cacheNameFor is stable for equal content and changes when a file changes', () => {
  const dir = makeSite();
  const files = listShellFiles(dir);
  const before = cacheNameFor(dir, files);
  assert.equal(cacheNameFor(dir, files), before);
  assert.match(before, /^shell-[0-9a-f]{12}$/);
  writeFileSync(join(dir, 'js/site.js'), 'changed');
  assert.notEqual(cacheNameFor(dir, files), before);
});

test('injectIntoServiceWorker fills both constants and rejects a template without them', () => {
  const out = injectIntoServiceWorker(TEMPLATE, 'shell-abc', ['/', '/css/site.css']);
  assert.match(out, /const CACHE_NAME = 'shell-abc';/);
  assert.match(out, /const CORE_ASSETS = \[\n {2}'\/',\n {2}'\/css\/site\.css',\n\];/);
  assert.throws(() => injectIntoServiceWorker('const x = 1;', 'a', []), /must declare/);
});

test('writeServiceWorker rewrites sw.js in the site directory', () => {
  const dir = makeSite();
  const { cacheName } = writeServiceWorker(dir);
  const sw = readFileSync(join(dir, 'sw.js'), 'utf8');
  assert.match(sw, new RegExp(`const CACHE_NAME = '${cacheName}';`));
  assert.match(sw, /'\/js\/deep\/x\.js'/);
});

test('icons are precached under content-versioned URLs', () => {
  const dir = makeSite();
  mkdirSync(join(dir, 'icons'));
  writeFileSync(join(dir, 'icons/icon.svg'), '<svg/>');
  const before = iconUrls(dir)['/icons/icon.svg'];
  assert.match(before, /^\/icons\/icon\.svg\?v=[0-9a-f]{8}$/);
  assert.ok(writeServiceWorker(dir).assets.includes(before));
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
