Run the full test suite across both `finance-tracker` and `investment-tracker` — unit tests, Playwright E2E tests, and design/test coverage check (or run all at once with `npm test`).

**Step 1 — Finance Tracker unit tests:**
```bash
npm run test:unit
```

**Step 2 — Finance Tracker Playwright E2E tests:**
```bash
npm run test:e2e
```

**Step 3 — Design/test coverage check:**
```bash
npm run test:coverage
```

**Step 4 — Investment Tracker unit tests:**
```bash
npm run test:investment:unit
```

**Step 5 — Investment Tracker Playwright E2E tests:**
```bash
npm run test:investment:e2e
```

Report results for each suite:
- Finance Tracker unit tests: show pass/fail count; on failure, list failing test names and error messages.
- Finance Tracker E2E tests: show pass/fail count; on failure, list failing test names and error messages.
- Coverage check: pass or list mismatches (uncovered design features, orphaned describes, orphaned unit suites).
- Investment Tracker unit tests: show pass/fail count; on failure, list failing test names and error messages.
- Investment Tracker E2E tests: show pass/fail count; on failure, list failing test names and error messages.

If all five pass, confirm success. If any fails, stop and report the failures — do NOT proceed with any commit, push, pull request, or merge.
