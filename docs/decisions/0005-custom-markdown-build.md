# 0005. A small custom build (Markdown → HTML into `dist/`)

Status: accepted — the generated service worker part was dropped with the PWA ([ADR 0007](0007-no-pwa.md)); the custom build stands.

## Context

The site used to be plain files in `src/`, served as-is. Notes and bookmarks written as Markdown need an HTML step.

## Decision

- `scripts/build.mjs` (with `markdown-it`, `highlight.js` and [Pagefind](https://pagefind.app/)) renders `content/` into
  `dist/` after copying `src/`. No site generator or framework: the page shapes are few and the templates are plain
  functions in `scripts/lib/`.
- `dist/` is the deployed artifact (`deploy.yml` runs `npm run build`). `src/` is only the static assets.
- The browser code stays buildless ES modules; only the content pipeline needs Node.

## Consequences

- `npm run dev` builds first, then serves `dist/` (needed for the search index and generated pages).
- Tests build against `tests/fixtures/content/`, never the real `content/`.
