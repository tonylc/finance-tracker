# Repository Development Workflow

Always follow the development workflow in `CLAUDE.md` before making any code or documentation changes in this repository.

## Mandatory Pre-Change Gate (No Exceptions)

For **any** feature, behavioral change, or bug fix (including follow-up fixes on an active branch):

1. **Read `CLAUDE.md` first** if not already loaded in the current session.
2. **Phase 1 — Plan with Test Specifications (before editing any files):**
   - Present a written plan containing:
     - Summary of the planned change
     - **Requirements Changes** (update `docs/requirements.md` for Finance Tracker, or `investment-tracker/docs/requirements.md` for Investment Tracker)
     - **Test Specifications** with the real `suite()`/`test()`/`assert()` unit test blocks (`tests.html` / `investment-tracker/tests.html`) and real `test.describe()`/`test()` E2E blocks (`e2e/*.spec.js` / `investment-tracker/e2e/*.spec.js`)
   - **Stop and wait for explicit user approval.** Do NOT write or edit any files until the user approves — even for straightforward bug fixes.
3. **Phase 2 — Implement (only after explicit approval):**
   - Update requirements doc → add failing unit & E2E tests and confirm they fail → implement the fix/feature → run the full `npm test` suite (all 4 suites across both apps) → commit and push as standalone `git` commands (never chained with `&&`).
