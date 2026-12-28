import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { markdownToBlocks, resolveUrl } from '../scripts/lib/threads-blocks.mjs';
import { POST_LIMIT, hashPosts, splitNote, threadsLength } from '../scripts/lib/threads-split.mjs';

const PATH = '/notes/ai/demo/';
const URL_OF_NOTE = `https://oleksiisedun.com${PATH}`;

/**
 * Splits a Markdown body as a note titled "Title".
 * @param {string} body
 * @returns {import('../scripts/lib/threads-split.mjs').Post[]} The posts.
 */
const split = (body) => splitNote({ title: 'Title', body, path: PATH });

/**
 * Removes the `i/n` numbering suffix from a post text.
 * @param {string} text
 * @returns {string} The text without numbering.
 */
const unnumbered = (text) => text.replace(/\n\n\d+\/\d+$/, '').replace(/^\d+\/\d+$/, '');

describe('threadsLength', () => {
  it('counts ordinary characters as one and emoji as UTF-8 bytes', () => {
    assert.equal(threadsLength('привіт'), 6);
    assert.equal(threadsLength('😀'), 4);
    assert.equal(threadsLength('a😀'), 5);
  });
});

describe('splitNote', () => {
  it('keeps a short note in one unnumbered post that ends with the note link', () => {
    const posts = split('Hello **world**.');
    assert.deepEqual(posts, [{ kind: 'text', text: `Title\n\nHello world.\n\n${URL_OF_NOTE}` }]);
  });

  it('splits a long note into numbered posts that all fit the limit and lose no sentence', () => {
    const sentences = Array.from({ length: 40 }, (_, i) => `Це речення номер ${i} про електроніку.`);
    const posts = split(sentences.join(' '));
    assert.ok(posts.length > 2);
    posts.forEach((post, index) => {
      assert.ok(threadsLength(post.text) <= POST_LIMIT, `post ${index + 1} too long`);
      assert.match(post.text, new RegExp(`${index + 1}/${posts.length}$`));
    });
    const all = posts.map((post) => unnumbered(post.text)).join(' ');
    for (const sentence of sentences) assert.ok(all.includes(sentence), sentence);
    assert.match(posts[posts.length - 1].text, new RegExp(`${URL_OF_NOTE}\\n\\n${posts.length}/${posts.length}$`));
  });

  it('cuts at paragraphs rather than inside them when they fit', () => {
    /**
     * @param {string} letter
     * @returns {string} A 241-character paragraph.
     */
    const paragraph = (letter) => `${letter.repeat(240)}.`;
    const posts = split(`${paragraph('a')}\n\n${paragraph('b')}\n\n${paragraph('c')}`);
    assert.ok(posts.some((post) => post.text.includes('a'.repeat(240)) && !post.text.includes('c'.repeat(240))));
  });

  it('never leaves a heading at the end of a post', () => {
    const filler = 'слово '.repeat(70).trim();
    const posts = split(`${filler}\n\n## Заголовок\n\n${filler}`);
    assert.ok(posts.length >= 2);
    for (const post of posts.slice(0, -1)) assert.ok(!/Заголовок\n\n\d+\/\d+$/.test(post.text), post.text);
    assert.ok(posts.some((post) => post.text.startsWith('Заголовок')));
  });

  it('respects the unique-link limit per post', () => {
    const links = Array.from({ length: 8 }, (_, i) => `https://example.com/page-${i}`).join(' ');
    const posts = split(links);
    for (const post of posts) {
      assert.ok(new Set(post.text.match(/https?:\/\/[^\s)]+/g) ?? []).size <= 5, post.text);
    }
    assert.ok(posts.length >= 2);
  });

  it('splits a single huge word by characters as a last resort', () => {
    const posts = split('x'.repeat(1200));
    posts.forEach((post) => assert.ok(threadsLength(post.text) <= POST_LIMIT));
    assert.equal(
      posts
        .map((post) => unnumbered(post.text))
        .join('')
        .split('x').length - 1,
      1200,
    );
  });

  it('replaces code and tables with a pointer to the site', () => {
    const posts = split('Text\n\n```js\nconst a = 1;\n```\n\n| a | b |\n| - | - |\n| 1 | 2 |\n');
    const text = posts[0].text;
    assert.match(text, /\[code — see the site\]/);
    assert.match(text, /\[table — see the site\]/);
    assert.doesNotMatch(text, /const a/);
  });

  it('words the placeholders in the language of the note', () => {
    const [post] = splitNote({ title: 'Title', body: '```js\nx\n```', path: PATH, lang: 'uk' });
    assert.match(post.text, /\[код — дивись на сайті\]/);
  });

  it('keeps lists as text with their order, including nested and ordered items', () => {
    const posts = split('- one\n  - nested\n- two\n\n1. first\n2. second\n');
    assert.match(posts[0].text, /• one\n {2}• nested\n• two\n\n1\. first\n2\. second/);
  });

  it('turns images into their own image posts with absolute URLs', () => {
    const posts = split('Before.\n\n![Схема](pics/a.png)\n\nAfter.');
    assert.deepEqual(
      posts.map((post) => post.kind),
      ['text', 'image', 'text'],
    );
    assert.equal(posts[1].imageUrl, `${URL_OF_NOTE}pics/a.png`);
    assert.match(posts[1].text, /^Схема\n\n2\/3$/);
    assert.match(posts[0].text, /^Title\n\nBefore\.\n\n1\/3$/);
  });

  it('honours the manual threads-break marker', () => {
    const posts = split('One.\n\n<!-- threads-break -->\n\nTwo.');
    assert.equal(posts.length, 2);
    assert.match(posts[0].text, /One\./);
    assert.doesNotMatch(posts[0].text, /Two\./);
    assert.match(posts[1].text, /^Two\./);
  });

  it('renders links as text plus URL and drops anchors and mailto', () => {
    const [post] = split('[site](https://example.com/a) [here](#top) [me](mailto:a@b.c) [rel](../other/)');
    assert.match(
      post.text,
      /site \(https:\/\/example\.com\/a\) here me rel \(https:\/\/oleksiisedun\.com\/notes\/ai\/other\/\)/,
    );
  });
});

describe('markdownToBlocks / resolveUrl', () => {
  it("keeps only the label of links to the note's attached files", () => {
    const [[block]] = markdownToBlocks('[start.sh](start.sh) and [other](../other/)', PATH);
    assert.deepEqual(block, {
      type: 'paragraph',
      text: 'start.sh and other (https://oleksiisedun.com/notes/ai/other/)',
    });
  });

  it('resolves relative URLs against the note page and rejects other schemes', () => {
    assert.equal(resolveUrl('a.png', PATH), `${URL_OF_NOTE}a.png`);
    assert.equal(resolveUrl('/x/', PATH), 'https://oleksiisedun.com/x/');
    assert.equal(resolveUrl('mailto:a@b.c', PATH), null);
    assert.equal(resolveUrl('#top', PATH), null);
  });

  it('returns one segment per manual break', () => {
    assert.equal(markdownToBlocks('a\n\n<!-- threads-break -->\n\nb', PATH).length, 2);
  });
});

describe('hashPosts', () => {
  it('is stable and changes with the text', () => {
    const a = [{ kind: 'text', text: 'a' }];
    assert.equal(hashPosts(a), hashPosts([{ kind: 'text', text: 'a' }]));
    assert.notEqual(hashPosts(a), hashPosts([{ kind: 'text', text: 'b' }]));
  });
});
