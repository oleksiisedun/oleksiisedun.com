# oleksiisedun.com

Personal site: notes and bookmarks (Markdown in `content/`) built into a static site, with a terminal and a virtual Al robot on the home page. Plain HTML/CSS/vanilla JS ES modules in the browser; a small Node build (`scripts/build.mjs`, `markdown-it`, Pagefind) produces `dist/`, which is what gets deployed. `src/` holds the static assets copied into `dist/` (CSS, JS, fonts, icons); everything outside it (`content/`, `worker/`, `scripts/`, `tests/`, `docs/`, tooling config) is not published as-is.

Setup, architecture overview (with diagram) and deployment live in [README.md](README.md); this file keeps only what an agent needs while editing.

The redesign (build step, notes/bookmarks, Al, Threads publishing) is implemented; the decisions behind it are in [docs/redesign-plan.md](docs/redesign-plan.md) and [docs/decisions/](docs/decisions/).

## Commands

```
npm run dev     # builds, then serves dist/ via `serve dist`
npm run build   # content/ + src/ -> dist/ (HTML pages, notes.json, Pagefind index)
npm run check   # aggregate: lint + lint:css + typecheck + format:check + test (seconds, no network)
```

Run `check` after edits. Individual scripts:

- `npm run threads:preview [-- <category>/<slug>]` — shows how notes split into Threads posts, publishes nothing. `npm run threads:publish` (CI only; needs the Meta secrets; `-- --baseline` marks existing notes as handled) publishes new notes.
- `npm run lint` — ESLint: modern-JS rules (`no-var`, `prefer-const`, `prefer-arrow-callback`, `prefer-template`) and typed JSDoc on every function (including nested arrow helpers).
- `npm run lint:css` — Stylelint (`recommended` + `color-no-hex`): raw hex colors belong only in the `:root` token blocks in `src/css/site.css`; use `var(--…)` elsewhere.
- `npm run typecheck` — `tsc` over `src/js/` with `checkJs` (non-strict), validating the JSDoc types. DOM lookups need a `/** @type {…} */` cast. ([ADR 0004](docs/decisions/0004-jsdoc-typecheck-non-strict.md))
- `npm run format:check` / `npm run format` — Prettier for `.js`/`.mjs`/`.json` (CSS, HTML and Markdown are not Prettier-formatted).
- `npm test` — Node's built-in runner (`node --test`, no extra dependency) over `tests/*.test.js`: elapsed-duration math (`handlers.js`), `templates.js` output, Al's pure logic (`al-emotions.js`), the build (`content.mjs`, rendering, pages, `notes.json`) against `tests/fixtures/content/` and `worker/worker.js`. DOM-heavy code (`terminal.js`, `al.js`, `logo-effect.js` wiring, `site.js`) is deliberately not unit-tested. Add a test alongside any change to the logic above.

CI (`.github/workflows/check.yml`) runs the same checks on pushes to `main` and on PRs. `.github/workflows/deploy.yml` runs `npm run build` and publishes `dist/` to GitHub Pages on pushes to `main`.

## Publishing to Threads

Pushing a new note to `main` publishes it to Threads automatically (deploy → `threads.yml`). Before pushing one, run `npm run threads:preview -- <category>/<slug>`, show the full post text to the user and wait for explicit approval. Notes with `draft: true` or `threads: false` are never published.

## Architecture

- `content/notes/<category>[/<subcategory>…]/<slug>.md`, `content/bookmarks/<slug>.md` — the content (frontmatter: `title`, `date`, `tags`, `description`, `lang` (`en` default, or `uk`; the interface is English, notes may be in either), `icon` (emoji for cards, or `svg:<name>` for a custom emblem from `scripts/lib/emblems.mjs`), `draft`, `url` for bookmarks, `threads`). Categories nest to any depth; a folder's `_index.md` (frontmatter `title`, `icon`, `description`, `order`; body = intro on the category page) holds its metadata, and without it the folder name is the title. No `CATEGORY_NAMES` list: names, icons and order come from `_index.md`.
- `scripts/build.mjs` — the build entry; `scripts/lib/content.mjs` (load + validate), `render.mjs` (markdown-it, heading ids, highlight.js), `categories.mjs` (category tree, reading order, previous/next), `layout.mjs` (head/header/footer), `fragments.mjs` (breadcrumbs, cards, section tree, pager, window frame), `pages.mjs` (page bodies), `strings.mjs` (all UI text), `icon-versions.mjs` (cache-busted icon links).
- `scripts/threads-*.mjs`, `scripts/lib/threads-*.mjs` — Threads publishing: `threads-blocks` (Markdown → plain text blocks), `threads-split` (500-char posts, numbering, link), `threads-api` (Graph API client + token refresh), `threads-ledger` (`content/threads.json`), `threads-publish` (chain publishing with resume). Workflows: `threads.yml` (after each deploy), `threads-token.yml` (weekly refresh). Setup: [docs/threads-setup.md](docs/threads-setup.md).
- `src/js/site.js` — client entry on every generated page: theme toggle, burger menu, collapsible TOC, search dialog (Pagefind), creates `Al`s (the home one answers the terminal window buttons, which move nothing), boots the terminal on the home page, and removes any service worker left by earlier versions (`legacy-sw-cleanup.js`).
- `src/js/config.js` — central config: prompt text, tuning constants, contact links, Al phrases, and the `COMMANDS` registry.
- `src/js/terminal.js` — `Terminal` class: input handling, command dispatch, typewriter output, history. Bound to the ids in the hero markup (`#terminal`, `#output`, `#typer`, `#hidden-input`).
- `src/js/handlers.js` — async handlers for dynamic commands (`analytics`, `trackers`) and static-file/unknown-command fallbacks.
- `src/js/templates.js` — HTML snippet generators for command output; `src/js/html.js` — `escapeHtml`, shared with the build.
- The robot is called Al («Ел» in Ukrainian). It speaks two languages: every phrase in `config.js` is `bilingual(uk, en)` (the bubble shows one of them, picked at random); the code never uses its original name.
- `src/js/al.js` / `al-model.js` / `al-emotions.js` / `css/al.css` — the robot is a CSS 3D model (no library): `al-model.js` generates flat `<i>` faces in a `preserve-3d` scene in design-grid units (`--u`; 1 mm of the real robot = 2.667 units, measured on the 3D model M5Stack publishes in its robot repository, which has no license file, so the mesh itself is not shipped), the head is a stack of thin rounded slices (solid from any angle), and the face art is inline SVG on the front of the head; `al.js` is the behavior class (it only sets `--al-yaw`/`--al-pitch` on the host; the real robot turns and nods, it never rolls sideways); `al-emotions.js` holds the pure logic (faces, head pose, baked face shading, cylinder faces, phrase picking).
- `src/js/logo-effect.js` — logo hover: letters scramble (pure `shuffleLetters` + DOM wiring); the effect is text-only (a glitch on the text left clipping artifacts).
- `src/css/site.css` (tokens, shared primitives, page layouts), `terminal.css` (home only), `al.css`.
- `src/commands/*.txt` — static text content for simple commands (`help`, `skills`).
- `worker/worker.js` — separate Cloudflare Worker (deployed independently) that proxies Cloudflare Analytics GraphQL API for the `analytics` command.
- `src/icons/` — `icon.svg` is the source icon (favicon): a hand-drawn front view of the 3D robot in the same grid units, so redraw it when the model's proportions change (`tests/icons.test.js` guards the screen size); PNGs are rasterized from it ([ADR 0003](docs/decisions/0003-icons-rasterized-without-permanent-sharp.md)).

## Adding a new terminal command

1. Register it in `COMMANDS` in `src/js/config.js` (with a `file` for static `.txt` content, or `null` for a custom handler; built-ins like `clear` are special-cased in `terminal.js` instead).
2. If static, add the content file under `src/commands/`.
3. If dynamic, add a handler to `COMMAND_HANDLERS` in `src/js/handlers.js` following the pattern of existing dynamic commands (`analytics`, `trackers`).
4. Update `src/commands/help.txt` to document the new command.

## Decision records

Why things that look wrong are intentional: [docs/decisions/](docs/decisions/) (icon regeneration, non-strict `checkJs`, the custom build, the Threads ledger, why there is no PWA; 0001 on the service worker and 0002 on Mochi are superseded). Read the relevant one before changing that area.

## Gotchas

- No PWA: there is no manifest or service worker ([ADR 0007](docs/decisions/0007-no-pwa.md)). Icon links in the generated HTML get a `?v=<content hash>` (`scripts/lib/icon-versions.mjs`), so link icons as quoted `/icons/…` paths.
- The terminal's static content lives in `src/commands/*.txt`, which the build copies as-is. The terminal also fires a `terminal-command` event on `document` for each submitted line; the home robot reacts to it (`AL_COMMAND_REACTIONS` in `config.js`).
- Colors: raw hex only in the `:root` token blocks of `site.css`; the accent is the single `--accent` token.
