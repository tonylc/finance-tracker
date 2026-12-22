# Finance Tracker — Session Memory

This file is auto-updated after each session compaction. It also serves as a place for Claude to record useful learnings, patterns, and user preferences discovered during sessions.

## Commit Discipline

Pure refactors must always land in a **separate commit** before feature changes. Never mix a refactor with a feature in the same commit.

## Verification

Run the affected app's test suite (`npm run test:finance` for Finance Tracker, `npm run test:investment` for Investment Tracker, or `npm test` for shared changes) and confirm all tests pass before considering any task complete.

## Product Requirements

Track basic feature/product requirements in `finance-tracker/docs/requirements.md` (Finance Tracker) and `investment-tracker/docs/requirements.md` (Investment Tracker) — lightweight, no heavy engineering design doc. Update the relevant doc when adding or changing user-facing features.

## BDD Phase 1 Approval Gate (All Features & Bug Fixes)

Always follow `CLAUDE.md` strictly before editing any files: present a written Phase 1 plan with real unit test (`tests.html`) and E2E test (`e2e/*.spec.js`) code blocks plus any requirements doc updates, then **stop and wait for explicit user approval** — even for bug fixes or follow-up fixes on an active feature branch. Never skip Phase 1 approval.

## Push Reporting

Always report the result of `git push` explicitly. If the push to remote fails, flag it clearly to the user — a successful local commit is irrelevant if the push failed.

## Auto-Push Feature Branch & Rebase-Main Verification

Use dynamic, intent-based `feat/<short-name>` branches via the `start-feature` and `rebase-main` skills, and always run `git` commands (`git fetch`, `git checkout`, `git push`, etc.) as **standalone commands** (never chained with `&&`) so prefix auto-approval works for any branch name. After Phase 1 approval and green tests in Phase 2, automatically commit and push `feat/<short-name>` to `origin`. On `rebase-main`, always rebase + fast-forward (no merge commits), re-run `npm test` **on `main`**, push `origin main`, wait for GitHub Actions CI to turn green on `main` (`wait_for_ci.py`), and only delete the feature branch after local tests and GitHub Actions are both green.

## Refactor Before Patching

When a bug fix doesn't fully resolve the issue and a second (or third) patch is needed
for the same symptom, stop and ask: is the root cause structural? If scattered
responsibilities or a missing single-source-of-truth is the cause, do the refactor first
(in its own commit), then the fix becomes trivial or disappears entirely.

Concrete trigger: if you find yourself writing a second commit to fix the same broken
behavior, treat that as a signal to reconsider the design before writing more patches.

## Test Every Pipeline Stage a Field Touches

When a feature adds a field or behavior that more than one stage of a pipeline reads,
unit-test EVERY stage that touches it — or add one integration/E2E test that crosses the
seam. Testing only the stage with the "interesting" logic leaves the seam untested.

Concrete miss: `description_fallback` was unit-tested in `parseTransaction` (where the
fallback logic lives) but not in `validateImport` (which also reads the description and
runs FIRST). Validation rejected blank-primary rows before the fallback could apply, so
the feature was broken for exactly its intended case. The import path is
`validateImport → parseTransaction`; both read `description`, so both needed coverage.

Do NOT justify skipping an E2E with "behavior is reachable through pure functions" unless
you have actually tested every pure function on the path. "Existing tests already thread
this through" is only true if an existing test exercises THIS specific input case.

---
## 2026-04-04 13:42



---
## 2026-04-08 10:17



---
## 2026-04-08 15:27



---
## 2026-04-10 02:53



---
## 2026-04-17 02:56



---
## 2026-05-08 06:07



---
## 2026-05-20 06:08



---
## 2026-06-04 03:02



---
## 2026-07-25 19:15



---
## 2026-08-02 20:14


