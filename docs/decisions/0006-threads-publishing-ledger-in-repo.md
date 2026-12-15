# 0006. Threads publishing: a ledger committed to the repo, chains resumed from it

Status: accepted

## Context

New notes are posted to Threads automatically. A note may need several posts (a first post and replies), the Threads API
can fail between posts, and the site has no backend or database. Publishing twice, or silently losing the link between a
note and its thread, are the failures to avoid.

## Decision

- `content/threads.json` (the ledger) maps `<category>/<slug>` to the total number of posts, a hash of the planned posts,
  the ids published so far and the link to the first post. It lives in git, next to the content.
- Every post id is written to the ledger right after the post goes out. A run that fails half way is resumed from the next
  post, replying to the last one; finished notes are never touched again, so editing a note republishes nothing. If a
  half-published note was edited (hash mismatch), the run stops and asks for a manual decision.
- `.github/workflows/threads.yml` runs after each successful deploy, commits the ledger even when publishing failed, and
  starts a redeploy with `gh workflow run` (pushes made with `GITHUB_TOKEN` do not trigger workflows), so notes get their
  "Discuss in Threads" link. A `concurrency` group keeps one run at a time; a run publishes at most 3 notes.
- `--baseline` marks existing notes as handled when publishing is first enabled, so they are not posted.
- The token is refreshed weekly by `threads-token.yml`, which writes it back with a separate fine-grained token
  (`GH_SECRETS_TOKEN`, Secrets read/write).

## Consequences

- The ledger changes via bot commits to `main`; pull before pushing.
- Without the secrets both workflows do nothing, so forks and the site build do not depend on Threads.
- The API client, splitter and orchestration take `fetch`/`sleep` as parameters and are covered by tests without network.
- Checked live on 2026-12-15 with a throwaway 4-post note (text, replies, an image post, permalink).
