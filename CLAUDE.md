# oleksiisedun.com

Personal site: notes and bookmarks (Markdown in `content/`) built into a static site, with a terminal and a virtual StackChan robot on the home page. Plain HTML/CSS/vanilla JS ES modules in the browser; a small Node build (`scripts/build.mjs`, `markdown-it`, Pagefind) produces `dist/`, which is what gets deployed. `src/` holds the static assets copied into `dist/` (CSS, JS, fonts, icons, manifest, service worker template); everything outside it (`content/`, `worker/`, `scripts/`, `tests/`, `docs/`, tooling config) is not published as-is.

Setup, architecture overview (with diagram) and deployment live in [README.md](README.md); this file keeps only what an agent needs while editing.

The redesign (build step, notes/bookmarks, StackChan, Threads publishing) is implemented; the decisions behind it are in [docs/redesign-plan.md](docs/redesign-plan.md) and [docs/decisions/](docs/decisions/).

## Commands

```
npm run dev     # builds, then serves dist/ via `serve dist`
npm run build   # content/ + src/ -> dist/ (HTML pages, notes.json, generated sw.js, Pagefind index)
npm run check   # aggregate: lint + lint:css + typecheck + format:check + check:sw + test (seconds, no network)
```

Run `check` after edits. Individual scripts:

- `npm run threads:preview [-- <category>/<slug>]` — shows how notes split into Threads posts, publishes nothing. `npm run threads:publish` (CI only; needs the Meta secrets; `-- --baseline` marks existing notes as handled) publishes new notes.
- `npm run lint` — ESLint: modern-JS rules (`no-var`, `prefer-const`, `prefer-arrow-callback`, `prefer-template`) and typed JSDoc on every function (including nested arrow helpers).
- `npm run lint:css` — Stylelint (`recommended` + `color-no-hex`): raw hex colors belong only in the `:root` token blocks in `src/css/site.css`; use `var(--…)` elsewhere.
- `npm run typecheck` — `tsc` over `src/js/` with `checkJs` (non-strict), validating the JSDoc types. DOM lookups need a `/** @type {…} */` cast. ([ADR 0004](docs/decisions/0004-jsdoc-typecheck-non-strict.md))
- `npm run format:check` / `npm run format` — Prettier for `.js`/`.mjs`/`.json` (CSS, HTML and Markdown are not Prettier-formatted).
- `npm run check:sw` — `scripts/check-sw.mjs`: the analytics host hardcoded in `src/sw.js` matches `ANALYTICS_ENDPOINT`, and the template still declares `CACHE_NAME`/`CORE_ASSETS` (the build fills those in).
- `npm test` — Node's built-in runner (`node --test`, no extra dependency) over `tests/*.test.js`: elapsed-duration math (`handlers.js`), `templates.js` output, StackChan's pure logic (`stackchan-emotions.js`), the build (`content.mjs`, rendering, pages, `notes.json`, service worker generation) against `tests/fixtures/content/`, `worker/worker.js` and `scripts/check-sw.mjs`. DOM-heavy code (`terminal.js`, `stackchan.js`, `matrix.js`, `gestures.js`, `site.js`) is deliberately not unit-tested. Add a test alongside any change to the logic above.

CI (`.github/workflows/check.yml`) runs the same checks on pushes to `main` and on PRs. `.github/workflows/deploy.yml` runs `npm run build` and publishes `dist/` to GitHub Pages on pushes to `main`.

## Architecture

- `content/notes/<category>/<slug>.md`, `content/bookmarks/<slug>.md` — the content (frontmatter: `title`, `date`, `tags`, `description`, `draft`, `url` for bookmarks, `threads`).
- `scripts/build.mjs` — the build entry; `scripts/lib/content.mjs` (load + validate), `render.mjs` (markdown-it, heading ids, highlight.js), `layout.mjs` (head/header/footer), `pages.mjs` (page bodies), `strings.mjs` (all UI text, category names), `service-worker.mjs` (precache list + hashed cache name).
- `scripts/threads-*.mjs`, `scripts/lib/threads-*.mjs` — Threads publishing: `threads-blocks` (Markdown → plain text blocks), `threads-split` (500-char posts, numbering, link), `threads-api` (Graph API client + token refresh), `threads-ledger` (`content/threads.json`), `threads-publish` (chain publishing with resume). Workflows: `threads.yml` (after each deploy), `threads-token.yml` (weekly refresh). Setup: [docs/threads-setup.md](docs/threads-setup.md).
- `src/js/site.js` — client entry on every generated page: theme toggle, burger menu, collapsible TOC, Ctrl K search (Pagefind), creates `StackChan`s, boots the terminal on the home page, registers the service worker.
- `src/js/config.js` — central config: prompt text, tuning constants, contact links, StackChan phrases, and the `COMMANDS` registry.
- `src/js/terminal.js` — `Terminal` class: input handling, command dispatch, typewriter output, history. Bound to the ids in the hero markup (`#terminal`, `#output`, `#typer`, `#hidden-input`).
- `src/js/handlers.js` — async handlers for dynamic commands (`analytics`, `trackers`, `notes`, `contact`) and static-file/unknown-command fallbacks.
- `src/js/templates.js` — HTML snippet generators for command output; `src/js/html.js` — `escapeHtml`, shared with the build.
- `src/js/stackchan.js` / `stackchan-emotions.js` / `css/stackchan.css` — the SVG robot (DOM class + pure logic: faces, head pose, phrase picking).
- `src/js/matrix.js` / `gestures.js` — Matrix rain overlay and the reusable triple-tap detector (StackChan trigger and the overlay's dismiss).
- `src/js/pwa.js` — `registerServiceWorker()`.
- `src/css/site.css` (tokens, shared primitives, page layouts), `terminal.css` (home only), `stackchan.css`.
- `src/commands/*.txt` — static text content for simple commands (`help`, `skills`).
- `worker/worker.js` — separate Cloudflare Worker (deployed independently) that proxies Cloudflare Analytics GraphQL API for the `analytics` command.
- `src/manifest.json` — PWA manifest. `src/sw.js` — service worker *template* (the build writes `dist/sw.js`): pages and JSON network-first, assets stale-while-revalidate, analytics network-only. Classic script with a hardcoded API hostname ([ADR 0001](docs/decisions/0001-classic-service-worker-with-hardcoded-host.md)).
- `src/icons/` — `icon.svg` is the source PWA icon; PNGs are rasterized from it ([ADR 0003](docs/decisions/0003-icons-rasterized-without-permanent-sharp.md)).

## Adding a new terminal command

1. Register it in `COMMANDS` in `src/js/config.js` (with a `file` for static `.txt` content, or `null` for a custom handler; built-ins like `clear` are special-cased in `terminal.js` instead).
2. If static, add the content file under `src/commands/`.
3. If dynamic, add a handler to `COMMAND_HANDLERS` in `src/js/handlers.js` following the pattern of existing dynamic commands (`analytics`, `trackers`, `notes`, `contact`).
4. Update `src/commands/help.txt` to document the new command.

## Decision records

Why things that look wrong are intentional: [docs/decisions/](docs/decisions/) (service worker as a classic script, icon regeneration, non-strict `checkJs`, the custom build and generated service worker, the Threads ledger; 0002 on Mochi is superseded). Read the relevant one before changing that area.

## Gotchas

- Easter egg: triple-tapping (touch) or triple-clicking (mouse) a StackChan opens a fullscreen Matrix digital rain overlay (`src/js/matrix.js`); triple-tapping/clicking anywhere while it's open closes it. It's not a terminal command, so it doesn't touch `COMMANDS`/`help.txt`.
- `matrix.js` can optionally request the Fullscreen API to hide the mobile browser's own address bar/toolbar, gated by `MATRIX_HIDE_BROWSER_CHROME` in `config.js` (off by default). It only works on Android Chrome; on iOS the browser chrome only disappears when the site is launched from the home screen as the installed PWA (`display: standalone` in `manifest.json`).
- Service worker: nothing to bump by hand — the build injects the shell file list and a content-hashed `CACHE_NAME` into `dist/sw.js`. Anything that should work offline must live under `src/css|js|fonts|icons|commands` (or be `manifest.json`); generated pages are cached at runtime.
- The terminal's static content lives in `src/commands/*.txt`, which the build copies as-is; `notes.json` is generated and read by the `notes` command.
- Colors: raw hex only in the `:root` token blocks of `site.css`; the accent is the single `--accent` token.
