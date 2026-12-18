# oleksiisedun.com

Personal site: notes and bookmarks written as Markdown, built into a static site, with an interactive terminal and a virtual Al robot on the home page.

Live at [oleksiisedun.com](https://oleksiisedun.com).

## Features

- Notes (by category) and bookmarks from Markdown files in `content/`; dark/light theme, search (Ctrl K), mobile layout
- Terminal in the hero: `help`, `analytics`, `trackers`, `clear`
- Bot (the code calls it Al; «Ел» in Ukrainian): a CSS 3D robot that follows the pointer, blinks, shows emotions, speaks (every phrase in Ukrainian and English, one picked at random) and falls asleep
- Site analytics proxied through a Cloudflare Worker
- Logo hover effect from dead.md: the letters scramble and settle back

## Tech

Vanilla JS ES modules and plain CSS in the browser. A small Node build (`scripts/build.mjs`, `markdown-it`, `highlight.js`, [Pagefind](https://pagefind.app/)) turns `content/` into static HTML in `dist/`. No framework or site generator. The decisions behind the build are in [docs/redesign-plan.md](docs/redesign-plan.md).

## Architecture

`scripts/build.mjs` copies `src/` (CSS, JS, fonts, icons) into `dist/`, renders every note and bookmark in `content/` into HTML pages, writes `notes.json`, and runs Pagefind to index the result. In the browser, `site.js` wires the theme toggle, menu and search, creates `Al` robots, and on the home page boots `Terminal`. `Terminal` dispatches typed commands: static commands fetch `.txt` files from `commands/`; dynamic ones delegate to handlers in `handlers.js` (`analytics` calls the Cloudflare Worker proxy). Notes are posted to Threads after each deploy: `scripts/threads-publish.mjs` splits new notes into numbered posts and records them in `content/threads.json`.

```mermaid
graph TD
  Content[("content/\nnotes and bookmarks\n(Markdown)")] --> Build["scripts/build.mjs"]
  Src[("src/\ncss, js, fonts,\nicons")] --> Build
  Build --> Dist[("dist/\nHTML pages, notes.json")]
  Build --> Pagefind["Pagefind\nsearch index"]
  Content --> Threads["scripts/threads-publish.mjs\n(CI after deploy)"]
  Threads --> Ledger[("content/threads.json")]
  Threads -->|Graph API| ThreadsAPI[("Threads")]
  Pagefind --> Dist

  Site["site.js\n(theme, menu, search)"] --> Al["al.js\n(CSS 3D robot)"]
  Site --> Terminal["terminal.js\n(home page only)"]

  Site --> Logo["logo-effect.js\n(logo hover scramble)"]
  Terminal -->|static commands| StaticFiles[("commands/*.txt")]
  Terminal -->|dynamic commands| Handlers["handlers.js"]
  Handlers -->|analytics| Worker["worker/worker.js\n(Cloudflare Worker)"]
  Worker -->|proxies| CFAnalytics[("Cloudflare\nAnalytics GraphQL")]
```

## Writing content

Add a Markdown file and push to `main`:

```
content/notes/<category>[/<subcategory>]/<slug>.md
content/notes/<category>/_index.md   # optional: title, icon, description, order of the category
content/bookmarks/<slug>.md
```

Frontmatter: `title`, `date` (YYYY-MM-DD) and optional `tags`, `description`, `lang` (`en` by default, or `uk`), `draft: true`, `threads: false` (do not post to Threads); bookmarks also need `url`. Category names, icons and order come from an optional `_index.md` in the category folder (`title`, `icon`, `description`, `order`); folders nest to any depth. Notes take an optional `icon`: an emoji, or `svg:<name>` for a custom emblem (`scripts/lib/emblems.mjs`; the same works in a category's `_index.md`).

New notes are posted to Threads automatically after deploy (a chain of numbered posts ending with the note link); `npm run threads:preview` shows the split without publishing. Setup and rules: [docs/threads-setup.md](docs/threads-setup.md), [docs/redesign-plan.md](docs/redesign-plan.md).

## Getting started

Requires Node.js 20.19+ (CI uses 22).

```
npm install
npm run dev     # builds, then serves dist/ at http://localhost:3000
npm run build   # content/ + src/ -> dist/ (also the search index)
npm run check   # aggregate of everything below (seconds, no network)
```

Individual checks: `npm run lint` (ESLint), `lint:css` (Stylelint), `typecheck` (`tsc` over the JSDoc types), `format:check` (Prettier), `test` (Node's built-in runner). Details in [CLAUDE.md](CLAUDE.md#commands).

## Usage

Type a command at the terminal prompt and press Enter:

```
$ help        # list available commands
$ trackers    # life trackers (time since a date)
$ analytics   # live site stats (needs the Worker to be reachable)
```

## Credits

Al is drawn after the open-source [Stack-chan](https://github.com/stack-chan/stack-chan) robot, and its emotions follow [m5stack-avatar](https://github.com/stack-chan/m5stack-avatar).

## Decision records

Non-obvious design choices are documented in [docs/decisions/](docs/decisions/).

## Deployment

- `npm run build` produces `dist/`, which `.github/workflows/deploy.yml` uploads as the GitHub Pages artifact on pushes to `main` (Pages source must be set to "GitHub Actions"). The custom domain lives in `src/CNAME`.
- `worker/worker.js` is a separate Cloudflare Worker, deployed independently — it's not part of the static site build.
