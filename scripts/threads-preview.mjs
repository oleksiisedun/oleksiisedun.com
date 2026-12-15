#!/usr/bin/env node
// Shows how notes would be split into Threads posts, publishing nothing.
//
// Usage: node scripts/threads-preview.mjs [--content <dir>] [<category>/<slug>]
//        npm run threads:preview -- [<category>/<slug>]

import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContent } from './lib/content.mjs';
import { POST_LIMIT, splitNote, threadsLength } from './lib/threads-split.mjs';

const args = process.argv.slice(2);
const contentIndex = args.indexOf('--content');
const contentDir =
  contentIndex === -1 ? join(fileURLToPath(new URL('..', import.meta.url)), 'content') : args[contentIndex + 1];
const only = args.find((arg, index) => !arg.startsWith('--') && args[index - 1] !== '--content');

const notes = loadContent(contentDir).notes.filter(
  (note) => note.threads && (!only || `${note.category}/${note.slug}` === only),
);
if (notes.length === 0) console.log(only ? `No publishable note "${only}"` : 'No notes to preview');

for (const note of notes) {
  const posts = splitNote(note);
  console.log(`\n=== ${note.category}/${note.slug}: ${posts.length} post${posts.length === 1 ? '' : 's'} ===`);
  posts.forEach((post, index) => {
    const label = post.kind === 'image' ? `image ${post.imageUrl}` : 'text';
    console.log(
      `\n--- ${index + 1}/${posts.length} (${label}, ${threadsLength(post.text)}/${POST_LIMIT}) ---\n${post.text}`,
    );
  });
}
