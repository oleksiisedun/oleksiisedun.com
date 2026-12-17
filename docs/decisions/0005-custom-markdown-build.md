# 0005. A small custom build (Markdown → HTML into `dist/`) with a generated service worker

Status: accepted

## Context

The site used to be plain files in `src/`, served as-is. Notes and bookmarks written as Markdown need an HTML step, and
the service worker's precache list plus `CACHE_NAME` used to be maintained (and guarded by a script) by hand.

## Decision

- `scripts/build.mjs` (with `markdown-it`, `highlight.js` and [Pagefind](https://pagefind.app/)) renders `content/` into
  `dist/` after copying `src/`. No site generator or framework: the page shapes are few and the templates are plain
  functions in `scripts/lib/`.
- `dist/` is the deployed artifact (`deploy.yml` runs `npm run build`). `src/` is only the static assets.
- `src/sw.js` is a template. The build injects every shell file (`css`, `js`, `fonts`, `icons`, `commands`,
  `manifest.json`) as `CORE_ASSETS` and a content hash as `CACHE_NAME`, so a changed file always invalidates old caches.
  Pages and JSON (`notes.json`) are network-first so lists never go stale; assets are stale-while-revalidate.
- The browser code stays buildless ES modules; only the content pipeline needs Node.

## Consequences

- `npm run dev` builds first, then serves `dist/` (needed for the search index and generated pages).
- Returning visitors with the old cache-first worker see the old page once, the new site on the next visit (checked
  by hand: old worker, then new build, then two reloads; offline reload of visited and unvisited pages also works).
- Anything that must work offline has to live under the shell directories in `src/`; generated pages are cached when
  visited.
- Tests build against `tests/fixtures/content/`, never the real `content/`.
