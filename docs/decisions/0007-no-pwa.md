# 0007. No PWA: no manifest, no service worker

Status: accepted

## Context

The site was an installable PWA with a generated service worker (network-first pages, cached assets, offline shell).
For a small personal site of notes and a terminal this added a lot of machinery: a generated worker, a precache list,
a cache-name hash, a hardcoded analytics host that had to be kept in sync (`check:sw`), and stale-cache surprises while
developing (an old worker kept serving old CSS/JS).

## Decision

Remove the manifest, `sw.js` and its generation and checks. Keep the favicon and the touch icon (`icon.svg`,
`icon-192.png`, `apple-touch-icon.png`) with their content-hash cache busting. `src/js/legacy-sw-cleanup.js` unregisters
workers and deletes caches left on visitors' browsers by earlier versions.

## Consequences

- No offline mode and no "Install" prompt; every page is a plain network request (GitHub Pages caching applies).
- `legacy-sw-cleanup.js` can be deleted once old visitors have had time to pick up the change (a few months).
- Reintroducing a PWA means restoring the worker, manifest and 512 px icon from git history (before this change).
