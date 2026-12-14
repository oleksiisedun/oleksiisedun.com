# Site redesign plan

Status: agreed on 2026-12-14, not yet implemented.

The terminal-only site becomes a static site with **Notes** and **Bookmarks** sections, and new notes are published to Threads automatically.

## Scope

- Redesign inspired by [dead.md](https://dead.md/): take its structure and mood, not its logo, skull, name or text.
- No backend: content is Markdown files in this repo.
- Notes and Bookmarks only, no blog.
- No on-site comments: discussion happens on Threads.
- Remove Mochi and add a virtual StackChan.

This introduces a build step (Markdown to HTML), which the project does not have today. Hosting stays on GitHub Pages; the Cloudflare Worker behind `analytics` is unchanged.

## Decisions

| Topic | Decision |
| --- | --- |
| Accent color | Orange, defined by one token so it is easy to change |
| Terminal | Lives in a window on the home page; command set and styling to be revisited |
| Build | Own script, no site generator |
| Language | Ukrainian for now, English may be added later |
| Long note on Threads | Full reply chain |
| Bookmarks on Threads | Not published |
| Initial note categories | AI, medicine, electronics (more may follow) |

## Design

Dark theme, monospace headings and navigation, orange accent.

| Page | Contents |
| --- | --- |
| All | Top menu (logo, Notes, Bookmarks, Ctrl K search, GitHub, theme), footer with contacts |
| Home | Hero: StackChan with name and tagline on the left, terminal window on the right; below, category cards and latest notes |
| Note | Section tree on the left, breadcrumbs, text, table of contents on the right, "Discuss on Threads" link |
| Bookmarks | Feed of cards styled as terminal windows |
| 404 | Sad StackChan and a link home |

- The terminal gets a new look closer to dead.md. Current commands: `help`, `skills`, `analytics`, `trackers`, `clear`; review the set in stage 3.
- Color and radius tokens in `:root`, separate for dark and light themes; the accent is a single token.
- Font: VT323 has no Cyrillic and dead.md's TX-02 is commercial. Proposal: self-hosted JetBrains Mono.
- Mobile: menu and section tree collapse into a burger, table of contents into a collapsed block.

## Content and build

Publishing a note or bookmark means adding a Markdown file and pushing to `main`.

```
content/
  notes/<category>/<slug>.md   # images alongside
  bookmarks/<slug>.md
  threads.json                 # ledger of what is already on Threads
```

| Frontmatter | Used by | Meaning |
| --- | --- | --- |
| `title`, `date` | both | Title and date |
| `tags`, `description` | both | Tags, link preview description |
| `draft` | both | `true`: excluded from the site and Threads |
| `url` | bookmarks | Original link; the comment is the file body |
| `threads` | notes | `false`: do not publish to Threads |

- `scripts/build.mjs` with `markdown-it` renders static HTML into `dist/`.
- Code highlighting at build time; search with [Pagefind](https://pagefind.app/).
- Every page has its own URL and Open Graph tags.
- UI strings live in one file, and the layout allows adding English later (for example `<slug>.en.md`).
- `deploy.yml` publishes `dist/` instead of `src/`.
- Service worker: network-first for HTML so note lists do not go stale; the build generates `CACHE_NAME` and the precache list.

## Threads publishing

GitHub Actions publishes a new note after deploy, as a first post plus replies to it.

```mermaid
graph TD
  push["Push Markdown to main"] --> deploy["Build and deploy site"]
  deploy --> check{"Note missing from ledger?"}
  check -->|yes| publish["Publish reply chain to Threads"]
  publish --> ledger["Commit threads.json"]
  ledger --> redeploy["Redeploy with discussion link"]
```

### Splitting rules

- 500 characters per post; emoji count as UTF-8 bytes ([posts](https://developers.facebook.com/docs/threads/posts)).
- Split on paragraphs and headings, then sentences, then words. Number posts as `2/7`.
- Strip Markdown markup, keep lists as text. Replace code blocks and tables with "see on the site".
- At most 5 unique links per post. Images go as separate image posts with a public URL.
- The last post links to the note.
- `<!-- threads-break -->` in a note forces a boundary.
- `npm run threads:preview` prints the split without publishing.

### Safety

- Only notes absent from `threads.json` are published; edits never republish.
- Save each post id right after publishing, so a failed run resumes where it stopped.
- One run at a time (`concurrency` in the workflow).

### Access and tokens

- A Meta app with `threads_basic`, `threads_content_publish` and `threads_manage_replies`. For one's own account a tester role should be enough without App Review (our reading of the docs, verify during setup).
- The long-lived token lasts 60 days ([tokens](https://developers.facebook.com/docs/threads/get-started/long-lived-tokens)). A weekly workflow refreshes it and stores it in GitHub Secrets, which needs a separate GitHub token.
- Permission grants last 90 days, and refreshing does not extend them for private profiles: use a public profile.
- Limits per 24 hours: 250 posts, 1,000 replies ([overview](https://developers.facebook.com/docs/threads/overview)). Wait about 30 seconds before `threads_publish`.

## StackChan

An own SVG/CSS widget modeled on the [open-source Stack-chan robot](https://github.com/stack-chan/stack-chan): cube body on servo axes, black screen, two eyes and a mouth.

- Head pans and tilts after the cursor or touch, blinks, "breathes".
- Expressions as in [m5stack-avatar](https://github.com/stack-chan/m5stack-avatar): neutral, happy, angry, sad, doubt, sleepy.
- Reacts to link hover, falls asleep when idle, is sad on 404, says lines in a speech bubble.
- Large in the home hero, small and out of the text's way elsewhere.
- Triple tap opens the Matrix rain, as Mochi does now.
- `prefers-reduced-motion` disables animation.
- Remove `mochi.js`, `mochi.css`, `MOCHI_*` constants and the status bar; contacts move to the footer.
- Credit the Stack-chan authors in the footer or README.

## Stages

Every stage ends with a green `npm run check`. Proposal: keep the new version on a separate branch until stages 1–3 are done.

1. **Build and content.** `content/`, `build.mjs`, build tests. Done when a test note renders as an HTML page.
2. **Design and pages.** Tokens, templates, search, mobile. Done when every page in the table works on phone and desktop.
3. **Terminal and StackChan.** Terminal restyled in the hero, command set reviewed, StackChan replaces Mochi.
4. **Threads.** Splitter with tests and preview first, then API, ledger, token refresh. Done when a test note is posted as a chain without duplicates. Prerequisite (owner): create the Meta app, get a token, add GitHub secrets.
5. **Wrap-up.** Service worker, README, CLAUDE.md, ADRs for the build step and ledger, offline check.
