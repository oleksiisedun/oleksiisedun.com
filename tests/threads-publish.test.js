import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createThreadsClient, refreshToken } from '../scripts/lib/threads-api.mjs';
import { isDone, readLedger, writeLedger } from '../scripts/lib/threads-ledger.mjs';
import { baselineNotes, pendingNotes, publishPending } from '../scripts/lib/threads-publish.mjs';

const TOKEN = 'secret-token-123';
let nextId = 0;

/**
 * Builds a note entry (long enough to need several posts when `long`).
 * @param {string} slug
 * @param {{ date?: string, threads?: boolean, long?: boolean }} [options]
 * @returns {import('../scripts/lib/content.mjs').Entry} A note.
 */
const note = (slug, { date = '2026-01-01', threads = true, long = false } = {}) => ({
  kind: 'note',
  slug,
  category: 'ai',
  path: `/notes/ai/${slug}/`,
  dir: '',
  title: slug,
  date,
  tags: [],
  description: '',
  url: null,
  threads,
  body: long
    ? Array.from({ length: 30 }, (_, i) => `Речення ${i} із достатньою кількістю слів для розбиття.`).join(' ')
    : 'Short.',
});

/**
 * A fake Threads client that records calls and can fail on a given publish.
 * @param {{ failOnPublish?: number }} [options] - 1-based publish call number to fail on.
 * @returns {import('../scripts/lib/threads-api.mjs').ThreadsClient & { calls: any[] }} The fake.
 */
const fakeClient = ({ failOnPublish = 0 } = {}) => {
  /** @type {any[]} */
  const calls = [];
  let published = 0;
  return {
    calls,
    async createContainer(options) {
      calls.push({ op: 'container', ...options });
      return `c${calls.length}`;
    },
    async waitUntilReady() {},
    async publish(containerId) {
      published++;
      if (published === failOnPublish) throw new Error('boom');
      calls.push({ op: 'publish', containerId });
      return `post-${++nextId}`;
    },
    async permalink(id) {
      return `https://www.threads.com/@me/post/${id}`;
    },
  };
};

/**
 * A sleep that returns immediately.
 * @returns {Promise<void>}
 */
const noSleep = async () => {};

describe('pendingNotes', () => {
  it('skips opted-out and finished notes, puts unfinished chains first, then oldest first', () => {
    const notes = [
      note('new-b', { date: '2026-02-02' }),
      note('new-a', { date: '2026-02-01' }),
      note('optout', { threads: false }),
      note('done'),
      note('partial', { date: '2026-03-01' }),
      note('skipped'),
    ];
    const ledger = {
      'ai/done': { total: 1, posts: ['x'] },
      'ai/partial': { total: 3, posts: ['y'] },
      'ai/skipped': { skipped: true },
    };
    assert.deepEqual(
      pendingNotes(notes, ledger).map((n) => n.slug),
      ['partial', 'new-a', 'new-b'],
    );
  });
});

describe('publishPending', () => {
  it('publishes a chain as replies, saves after every post and stores the link', async () => {
    const client = fakeClient();
    const ledger = {};
    let saves = 0;
    const handled = await publishPending({
      notes: [note('long', { long: true })],
      ledger,
      client,
      save: () => saves++,
      delayMs: 0,
      sleep: noSleep,
    });
    assert.deepEqual(handled, ['ai/long']);
    const entry = ledger['ai/long'];
    assert.ok(entry.total > 1);
    assert.equal(entry.posts.length, entry.total);
    assert.equal(entry.url, `https://www.threads.com/@me/post/${entry.posts[0]}`);
    assert.ok(saves >= entry.total);
    const containers = client.calls.filter((c) => c.op === 'container');
    assert.equal(containers[0].replyToId, undefined);
    assert.equal(containers[1].replyToId, entry.posts[0]);
    assert.equal(containers[2].replyToId, entry.posts[1]);
  });

  it('never publishes a note twice', async () => {
    const ledger = {};
    const notes = [note('once')];
    await publishPending({ notes, ledger, client: fakeClient(), save() {}, delayMs: 0, sleep: noSleep });
    const second = fakeClient();
    const handled = await publishPending({ notes, ledger, client: second, save() {}, delayMs: 0, sleep: noSleep });
    assert.deepEqual(handled, []);
    assert.equal(second.calls.filter((c) => c.op === 'container').length, 0);
  });

  it('resumes a half-published chain from the next post after a failure', async () => {
    const ledger = {};
    const notes = [note('long', { long: true })];
    await assert.rejects(
      publishPending({
        notes,
        ledger,
        client: fakeClient({ failOnPublish: 3 }),
        save() {},
        delayMs: 0,
        sleep: noSleep,
      }),
      /boom/,
    );
    assert.equal(ledger['ai/long'].posts.length, 2);
    assert.equal(isDone(ledger['ai/long']), false);

    const resume = fakeClient();
    await publishPending({ notes, ledger, client: resume, save() {}, delayMs: 0, sleep: noSleep });
    const containers = resume.calls.filter((c) => c.op === 'container');
    assert.equal(containers[0].replyToId, ledger['ai/long'].posts[1]);
    assert.equal(ledger['ai/long'].posts.length, ledger['ai/long'].total);
    assert.equal(new Set(ledger['ai/long'].posts).size, ledger['ai/long'].total);
  });

  it('refuses to resume a chain whose note was edited in between', async () => {
    const ledger = {};
    await assert.rejects(
      publishPending({
        notes: [note('long', { long: true })],
        ledger,
        client: fakeClient({ failOnPublish: 2 }),
        save() {},
        delayMs: 0,
        sleep: noSleep,
      }),
    );
    const edited = { ...note('long', { long: true }), body: 'Completely different text.' };
    await assert.rejects(
      publishPending({ notes: [edited], ledger, client: fakeClient(), save() {}, delayMs: 0, sleep: noSleep }),
      /edited while its Threads chain was half published/,
    );
  });

  it('publishes at most maxNotes per run', async () => {
    const ledger = {};
    const logs = [];
    const handled = await publishPending({
      notes: [note('a', { date: '2026-01-01' }), note('b', { date: '2026-01-02' }), note('c', { date: '2026-01-03' })],
      ledger,
      client: fakeClient(),
      save() {},
      maxNotes: 2,
      delayMs: 0,
      sleep: noSleep,
      log: (line) => logs.push(line),
    });
    assert.deepEqual(handled, ['ai/a', 'ai/b']);
    assert.match(logs[0], /3 notes are pending; publishing 2/);
  });

  it('adds a missing link to a finished chain without republishing', async () => {
    const ledger = { 'ai/x': { total: 1, hash: 'h', posts: ['p1'] } };
    const client = fakeClient();
    await publishPending({ notes: [note('x')], ledger, client, save() {}, delayMs: 0, sleep: noSleep });
    assert.equal(ledger['ai/x'].url, 'https://www.threads.com/@me/post/p1');
    assert.equal(client.calls.length, 0);
  });
});

describe('baselineNotes and ledger files', () => {
  it('marks existing notes as skipped and leaves entries and opted-out notes alone', () => {
    const ledger = { 'ai/old': { total: 1, posts: ['x'] } };
    const marked = baselineNotes([note('old'), note('new'), note('no', { threads: false })], ledger);
    assert.deepEqual(marked, ['ai/new']);
    assert.deepEqual(ledger['ai/new'], { skipped: true });
    assert.equal(ledger['ai/no'], undefined);
  });

  it('writes sorted, newline-terminated JSON and reads it back', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'ledger-')), 'threads.json');
    assert.deepEqual(readLedger(file), {});
    writeLedger(file, { 'b/x': { skipped: true }, 'a/y': { skipped: true } });
    const text = readFileSync(file, 'utf8');
    assert.ok(text.indexOf('a/y') < text.indexOf('b/x'));
    assert.ok(text.endsWith('\n'));
    assert.deepEqual(readLedger(file), { 'a/y': { skipped: true }, 'b/x': { skipped: true } });
  });
});

describe('createThreadsClient', () => {
  /**
   * A fetch stub that answers from a queue and records requests.
   * @param {{ ok?: boolean, status?: number, body: any }[]} responses
   * @returns {{ fetch: typeof fetch, requests: { url: string, init: any }[] }} The stub.
   */
  const stubFetch = (responses) => {
    /** @type {{ url: string, init: any }[]} */
    const requests = [];
    return {
      requests,
      fetch: /** @type {any} */ (
        async (/** @type {string} */ url, /** @type {any} */ init) => {
          requests.push({ url, init });
          const { ok = true, status = 200, body } = /** @type {any} */ (responses.shift());
          return { ok, status, json: async () => body };
        }
      ),
    };
  };

  it('creates containers with reply_to_id and image fields, sending the token in the body', async () => {
    const { fetch, requests } = stubFetch([{ body: { id: 'c1' } }, { body: { id: 'c2' } }]);
    const client = createThreadsClient({ token: TOKEN, userId: '42', fetch });
    assert.equal(await client.createContainer({ text: 'hi', replyToId: 'p0' }), 'c1');
    await client.createContainer({ text: 'pic', imageUrl: 'https://x/y.png' });

    assert.equal(requests[0].url, 'https://graph.threads.com/v1.0/42/threads');
    const first = new URLSearchParams(requests[0].init.body);
    assert.equal(first.get('media_type'), 'TEXT');
    assert.equal(first.get('text'), 'hi');
    assert.equal(first.get('reply_to_id'), 'p0');
    assert.equal(first.get('access_token'), TOKEN);
    assert.ok(!requests[0].url.includes(TOKEN));
    const second = new URLSearchParams(requests[1].init.body);
    assert.equal(second.get('media_type'), 'IMAGE');
    assert.equal(second.get('image_url'), 'https://x/y.png');
  });

  it('publishes a container and reads the permalink', async () => {
    const { fetch, requests } = stubFetch([{ body: { id: 'm1' } }, { body: { permalink: 'https://threads/p/1' } }]);
    const client = createThreadsClient({ token: TOKEN, userId: '42', fetch });
    assert.equal(await client.publish('c1'), 'm1');
    assert.equal(new URLSearchParams(requests[0].init.body).get('creation_id'), 'c1');
    assert.equal(await client.permalink('m1'), 'https://threads/p/1');
    assert.match(requests[1].url, /\/m1\?.*fields=permalink/);
  });

  it('polls the container status until it is FINISHED and fails on ERROR', async () => {
    const ok = stubFetch([{ body: { status: 'IN_PROGRESS' } }, { body: { status: 'FINISHED' } }]);
    let sleeps = 0;
    await createThreadsClient({
      token: TOKEN,
      userId: '42',
      fetch: ok.fetch,
      sleep: async () => void sleeps++,
    }).waitUntilReady('c1');
    assert.equal(sleeps, 1);

    const bad = stubFetch([{ body: { status: 'ERROR', error_message: 'bad image' } }]);
    await assert.rejects(
      createThreadsClient({ token: TOKEN, userId: '42', fetch: bad.fetch, sleep: noSleep }).waitUntilReady('c1'),
      /ERROR: bad image/,
    );
  });

  it('reports API errors without leaking the token', async () => {
    const { fetch } = stubFetch([{ ok: false, status: 400, body: { error: { message: `Invalid token ${TOKEN}` } } }]);
    const client = createThreadsClient({ token: TOKEN, userId: '42', fetch });
    await assert.rejects(client.publish('c1'), (error) => {
      assert.match(error.message, /Invalid token \*\*\*/);
      assert.ok(!error.message.includes(TOKEN));
      return true;
    });
  });
});

describe('refreshToken', () => {
  it('returns the new token and lifetime', async () => {
    const fetch = /** @type {any} */ (
      async () => ({
        ok: true,
        status: 200,
        json: async () => ({ access_token: 'fresh', expires_in: 5184000 }),
      })
    );
    assert.deepEqual(await refreshToken(TOKEN, fetch), { token: 'fresh', expiresIn: 5184000 });
  });

  it('fails clearly when Meta rejects the token', async () => {
    const fetch = /** @type {any} */ (
      async () => ({
        ok: false,
        status: 400,
        json: async () => ({ error: { message: `expired ${TOKEN}` } }),
      })
    );
    await assert.rejects(refreshToken(TOKEN, fetch), /refresh failed: expired \*\*\*/);
  });
});
