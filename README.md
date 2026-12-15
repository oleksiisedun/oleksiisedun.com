# oleksiisedun.com

Personal site: notes and bookmarks written as Markdown, built into a static site, with an interactive terminal and a virtual StackChan robot on the home page.

Live at [oleksiisedun.com](https://oleksiisedun.com).

## Features

- Notes (by category) and bookmarks from Markdown files in `content/`; dark/light theme, search (Ctrl K), mobile layout
- Terminal in the hero: `help`, `notes`, `skills`, `contact`, `analytics`, `trackers`, `clear`
- StackChan: an SVG robot that follows the pointer, blinks, shows emotions, speaks and falls asleep
- Site analytics proxied through a Cloudflare Worker
- Installable PWA: pages are network-first, the shell works offline; analytics always fetches live
- Easter egg: triple-tap (touch) or triple-click (mouse) StackChan for a fullscreen Matrix digital rain effect; triple-tap/click anywhere or press Escape to dismiss

## Tech

Vanilla JS ES modules and plain CSS in the browser. A small Node build (`scripts/build.mjs`, `markdown-it`, `highlight.js`, [Pagefind](https://pagefind.app/)) turns `content/` into static HTML in `dist/`. No framework or site generator. The planned rest of the redesign is in [docs/redesign-plan.md](docs/redesign-plan.md).

## Architecture

`scripts/build.mjs` copies `src/` (CSS, JS, fonts, icons, manifest, service worker template) into `dist/`, renders every note and bookmark in `content/` into HTML pages, writes `notes.json` for the terminal, generates `sw.js` with a content-hashed cache name, and runs Pagefind to index the result. In the browser, `site.js` wires the theme toggle, menu and search, creates `StackChan` robots, and on the home page boots `Terminal`. `Terminal` dispatches typed commands: static commands fetch `.txt` files from `commands/`; dynamic ones delegate to handlers in `handlers.js` (`analytics` calls the Cloudflare Worker proxy, `notes` reads `notes.json`). Triple-tapping StackChan opens the Matrix rain overlay.

```mermaid
graph TD
  Content[("content/\nnotes and bookmarks\n(Markdown)")] --> Build["scripts/build.mjs"]
  Src[("src/\ncss, js, fonts,\nicons, sw.js template")] --> Build
  Build --> Dist[("dist/\nHTML pages, notes.json,\ngenerated sw.js")]
  Build --> Pagefind["Pagefind\nsearch index"]
  Pagefind --> Dist

  Site["site.js\n(theme, menu, search)"] --> StackChan["stackchan.js\n(SVG robot)"]
  Site --> Terminal["terminal.js\n(home page only)"]
  Site --> PWA["pwa.js\n(registerServiceWorker)"]

  StackChan -->|triple-tap| Matrix["matrix.js\n(fullscreen rain overlay)"]
  Terminal -->|static commands| StaticFiles[("commands/*.txt")]
  Terminal -->|dynamic commands| Handlers["handlers.js"]
  Handlers -->|notes| NotesJson[("notes.json")]
  Handlers -->|analytics| Worker["worker/worker.js\n(Cloudflare Worker)"]
  Worker -->|proxies| CFAnalytics[("Cloudflare\nAnalytics GraphQL")]

  PWA -->|registers| SW["sw.js\n(pages network-first,\nassets cached,\nAPI network-only)"]
```

## Writing content

Add a Markdown file and push to `main`:

```
content/notes/<category>/<slug>.md
content/bookmarks/<slug>.md
```

Frontmatter: `title`, `date` (YYYY-MM-DD) and optional `tags`, `description`, `draft: true`, `threads: false` (do not post to Threads); bookmarks also need `url`. Category display names live in `scripts/lib/strings.mjs`.

New notes are posted to Threads automatically after deploy (a chain of numbered posts ending with the note link); `npm run threads:preview` shows the split without publishing. Setup and rules: [docs/threads-setup.md](docs/threads-setup.md), [docs/redesign-plan.md](docs/redesign-plan.md).

## Getting started

Requires Node.js 20.19+ (CI uses 22).

```
npm install
npm run dev     # builds, then serves dist/ at http://localhost:3000
npm run build   # content/ + src/ -> dist/ (also the search index)
npm run check   # aggregate of everything below (seconds, no network)
```

Individual checks: `npm run lint` (ESLint), `lint:css` (Stylelint), `typecheck` (`tsc` over the JSDoc types), `format:check` (Prettier), `check:sw` (analytics host in the service worker template matches `config.js`), `test` (Node's built-in runner). Details in [CLAUDE.md](CLAUDE.md#commands).

## Usage

Type a command at the terminal prompt and press Enter:

```
$ help        # list available commands
$ notes       # latest notes
$ analytics   # live site stats (needs the Worker to be reachable)
```

## Credits

StackChan is drawn after the open-source [Stack-chan](https://github.com/stack-chan/stack-chan) robot, and its emotions follow [m5stack-avatar](https://github.com/stack-chan/m5stack-avatar).

## Decision records

Non-obvious design choices are documented in [docs/decisions/](docs/decisions/).

## Deployment

- `npm run build` produces `dist/`, which `.github/workflows/deploy.yml` uploads as the GitHub Pages artifact on pushes to `main` (Pages source must be set to "GitHub Actions"). The custom domain lives in `src/CNAME`.
- `worker/worker.js` is a separate Cloudflare Worker, deployed independently — it's not part of the static site build.
