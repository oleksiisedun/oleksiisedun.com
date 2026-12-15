import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SCRIPT = new URL('../scripts/check-sw.mjs', import.meta.url).pathname;

/**
 * Writes the fixture's sw.js template with the given analytics host.
 * @param {string} root - Fixture root.
 * @param {{ host?: string, omit?: string[] }} [options] - `omit` names constants to leave out.
 * @returns {void}
 */
const writeSw = (root, { host = 'api.example.dev', omit = [] } = {}) => {
  const lines = [
    "const CACHE_NAME = 'dev';",
    "const CORE_ASSETS = ['/'];",
    `const NETWORK_ONLY_HOSTS = ['${host}'];`,
  ].filter((line) => !omit.some((name) => line.includes(name)));
  writeFileSync(join(root, 'src/sw.js'), `${lines.join('\n')}\n`);
};

/**
 * Builds a minimal fixture (config.js + sw.js under `src/`) with a copy of the script inside,
 * since the script resolves its root from its own location.
 * @returns {string} Path of the fixture root.
 */
const makeFixture = () => {
  const root = mkdtempSync(join(tmpdir(), 'check-sw-'));
  mkdirSync(join(root, 'scripts'));
  mkdirSync(join(root, 'src/js'), { recursive: true });
  cpSync(SCRIPT, join(root, 'scripts/check-sw.mjs'));
  writeFileSync(join(root, 'package.json'), '{"type":"module"}');
  writeFileSync(join(root, 'src/js/config.js'), "export const ANALYTICS_ENDPOINT = 'https://api.example.dev/';");
  writeSw(root);
  return root;
};

/**
 * Runs the fixture's copy of check-sw.mjs.
 * @param {string} root - Fixture root.
 * @returns {import('node:child_process').SpawnSyncReturns<string>}
 */
const runCheck = (root) => spawnSync('node', [join(root, 'scripts/check-sw.mjs')], { encoding: 'utf8' });

describe('check-sw.mjs', () => {
  /** @type {string} */
  let root;

  before(() => {
    root = makeFixture();
  });
  after(() => rmSync(root, { recursive: true, force: true }));

  it('passes for a consistent service worker template', () => {
    writeSw(root);
    const result = runCheck(root);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /check-sw: OK/);
  });

  it('fails when the analytics host drifts from config.js', () => {
    writeSw(root, { host: 'old.example.dev' });
    const result = runCheck(root);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /NETWORK_ONLY_HOSTS does not include api\.example\.dev/);
  });

  it('fails when the template loses a constant the build fills in', () => {
    writeSw(root, { omit: ['CACHE_NAME'] });
    const result = runCheck(root);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /no longer declares CACHE_NAME/);
  });
});
