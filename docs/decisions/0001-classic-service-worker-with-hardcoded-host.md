# 0001. Service worker is a classic script with a hardcoded analytics host

Status: superseded — the PWA and its service worker were removed ([ADR 0007](0007-no-pwa.md)).

## Context

The rest of the site is ES modules and shares constants through `src/js/config.js`. `sw.js` looks like it should import
`ANALYTICS_ENDPOINT` from there, and look like a module too.

## Decision

`sw.js` stays a classic (non-module) script, registered without `{ type: 'module' }`, and hardcodes the analytics
hostname in `NETWORK_ONLY_HOSTS` instead of importing it.

- Classic workers run everywhere; module service workers need newer browser support, and this file has no other reason
  to need it.
- A classic script can't `import` `config.js`, so the hostname is duplicated by necessity.

## Consequences

- The duplicate can drift. `npm run check:sw` (`scripts/check-sw.mjs`) fails if `NETWORK_ONLY_HOSTS` doesn't include the
  host of `ANALYTICS_ENDPOINT`.
- `sw.js` can't use `import`; keep it dependency-free.
- `src/sw.js` is a template: the build (`scripts/lib/service-worker.mjs`) injects `CORE_ASSETS` and a content-hashed `CACHE_NAME`, so there is nothing to keep in sync by hand besides the host.
