## Workflow Orchestration

### 1. Plan Node Default
- Enter plan mode for ANY non-trivial task (3+ steps or architectural decisions)
- If something goes sideways, STOP and re-plan immediately - don't keep pushing
- Use plan mode for verification steps, not just building
- Write detailed specs upfront to reduce ambiguity

### 2. Subagent Strategy
- Use subagents liberally to keep main context window clean
- Offload research, exploration, and parallel analysis to subagents
- For complex problems, throw more compute at it via subagents
- One tack per subagent for focused execution

### 3. Self-Improvement Loop
- After ANY correction from the user: update `memory/lessons.md` with the pattern
- Write rules for yourself that prevent the same mistake
- Ruthlessly iterate on these lessons until mistake rate drops
- Review lessons at session start for relevant project

### 4. Verification Before Done
- Never mark a task complete without proving it works
- Diff behavior between main and your changes when relevant
- Ask yourself: "Would a staff engineer approve this?"
- Run tests, check logs, demonstrate correctness

### 5. Demand Elegance (Balanced)
- For non-trivial changes: pause and ask "is there a more elegant way?"
- If a fix feels hacky: "Knowing everything I know now, implement the elegant solution"
- Skip this for simple, obvious fixes - don't over-engineer
- Challenge your own work before presenting it

### 6. Autonomous Bug Fixing
- When given a bug report: just fix it. Don't ask for hand-holding
- Point at logs, errors, failing tests - then resolve them
- Zero context switching required from the user
- Go fix failing CI tests without being told how

## Task Management

1. **Plan First**: Write plan to `tasks/todo.md` with checkable items
2. **Verify Plan**: Check in before starting implementation
3. **Track Progress**: Mark items complete as you go
4. **Explain Changes**: High-level summary at each step
5. **Document Results**: Add review section to `tasks/todo.md`
6. **Capture Lessons**: Update `tasks/lessons.md` after corrections

## Core Principles

- **Simplicity First**: Make every change as simple as possible. Impact minimal code.
- **No Laziness**: Find root causes. No temporary fixes. Senior developer standards.
- **Minimal Impact**: Changes should only touch what's necessary. Avoid introducing bugs.
workflow_orchestration.md
Displaying workflow_orchestration.md.



## Feature Development Workflow (End-to-End)

Every feature or behavioral change follows this end-to-end lifecycle from branch creation to `main`:

1. **Create a feature branch from latest `origin/main`:**
   ```bash
   git fetch origin main && git checkout -b feat/<short-name> origin/main
   ```
   *(If continuing an existing feature branch, rebase onto `origin/main` first: `git fetch origin main && git rebase origin/main`.)*
2. **Plan with Test Specifications (BDD Phase 1 — before writing code):**
   - Present a written plan containing exact **Unit tests**, **E2E tests**, and **Design Doc changes** (`docs/design.md`).
   - **Stop and wait for explicit user approval** before editing any files.
3. **Implement with TDD/BDD (BDD Phase 2 — after approval):**
   - Update `docs/design.md` with the approved design changes.
   - Add the approved unit tests and Playwright E2E tests and confirm the new tests fail.
   - Implement the feature (keep any pure refactor in a separate commit before the feature commit).
   - If implementation diverges from the plan, update `docs/design.md` and tests to match.
4. **Run ALL test suites locally before committing or pushing:**
   ```bash
   npm test
   ```
   Runs all 5 suites across both apps: Finance Tracker unit + Playwright E2E + `check-coverage.js`, and Investment Tracker unit + Playwright E2E. **Never commit, push, open a PR, or merge with a failing test.**
5. **Stage on GitHub for testing & CI:**
   ```bash
   git push -u origin feat/<short-name>
   ```
   - GitHub Actions (`.github/workflows/tests.yml`) automatically runs all 5 test suites on every push and pull request.
   - Test and verify the feature on the staged branch before merging.
6. **Merge back to `main` only after user confirmation:**
   Once the user confirms everything works as expected and CI is green:
   - Rebase onto latest `origin/main`: `git fetch origin main && git rebase origin/main`
   - Re-run all tests (`npm test`)
   - Fast-forward `main` and push (`git checkout main && git merge --ff-only feat/<short-name> && git push origin main`), or merge via GitHub Pull Request after CI passes.

## Memory

When you discover something worth remembering across sessions — a user preference, a recurring pattern, a key decision — append it to `memory/notes.md`. Keep entries concise and useful.

## BDD Workflow — Required for All Feature Work

For any task that involves adding or changing application behavior, follow this two-phase process without exception.

### Phase 1 — Plan with Test Specifications (before writing any code)

When asked to implement a feature or fix, produce a written plan that includes a **"Test Specifications"** section. This section must contain the actual test code for **both** suites — not pseudocode, not descriptions, but the real blocks that will be pasted into the files:

- **Unit tests:** `suite()`/`test()`/`assert()` blocks for `tests.html`
- **E2E tests:** `test.describe()`/`test()` blocks for the appropriate `e2e/*.spec.js` file

Also include a **"Design Doc Changes"** section showing exactly what will be added, changed, or removed in `docs/design.md` — new `#### Feature Name` headings, updated engineering specs, revised data shapes, etc.

Use descriptive test names that read like behavior specs:
- `'given <context>, when <action>, <expected result>'`
- or a plain declarative statement of the expected behavior

Example Test Specifications section:

**Unit tests (`tests.html`):**
```javascript
suite('formatCurrency', () => {
  test('given a negative number, formats with minus sign and two decimals', () => {
    assertEqual(formatCurrency(-1234.5), '-$1,234.50');
  });

  test('given zero, returns $0.00', () => {
    assertEqual(formatCurrency(0), '$0.00');
  });
});
```

**E2E tests (`e2e/load.spec.js` or whichever spec applies):**
```javascript
test.describe('Feature Name', () => {
  test('given context, when action, expected result', async ({ page }) => {
    await seedAccounts(page);
    await page.goto('index.html');
    // ...
  });
});
```

**Stop after presenting the plan. Do not write any files. Wait for the user to explicitly approve.**

### Phase 2 — Implement (only after user approves the plan)

Once the user approves, proceed in this strict order:

1. **Update `docs/design.md`** with the approved changes from the "Design Doc Changes" section.

2. **Write both sets of failing tests.**
   - Add the approved `suite()`/`test()` blocks to `tests.html` in the matching section (see **Testing Pyramid** below for structure). Use the existing comment separator style (`// ── SuiteName ──...`).
   - Add the approved `test.describe()`/`test()` blocks to the appropriate `e2e/*.spec.js` file.
   - Run `/tests` — both the new unit tests and the new E2E tests must fail at this point.

3. **Implement the source code.** Make the changes to `index.html` needed to make the new tests pass.

4. **Verify all tests pass.** Run `/tests` and confirm both suites are green before committing.

5. **If implementation required changes** from the approved plan (different function signature, new data field, revised behaviour), go back and update `docs/design.md` and the tests to match before committing.

### Scope

Apply this workflow for:
- Any new function or symbol added to `__financeLib`
- Any behavioral change to an existing library function
- Any UI feature that depends on new or changed library logic

## Testing Pyramid

**Unit tests** (`tests.html`) exhaustively cover all behaviors, edge cases, and error conditions for every library function in `__financeLib`. If a behavior can be exercised through a pure function, it belongs here.

**E2E tests** (`e2e/*.spec.js`) verify UI wiring — not behavior. For each `#### Feature Name` in design.md, the E2E suite needs:
- **One success path** showing the feature works end-to-end through the browser
- **One error path** per distinct error *presentation* (different UI feedback = distinct)

Do **not** repeat in E2E what unit tests already prove. If `buildHeaderMap` unit tests cover 8 validation cases, the E2E only needs one case to confirm errors surface in the form.

**Push coverage down whenever possible.** If a behavior can be tested via a library function in `tests.html`, test it there. Only escalate to E2E when the behavior is UI-specific (DOM state, focus, rendering) or cannot be reached through a library function.

### `tests.html` structure

Organized to mirror design.md. View-specific suites go under their view heading; suites shared across views cluster under a "Shared" heading:

```
§2.2 Budget           — filterByMonth, aggregateByCategory, totalSpend, getMonthList
§2.3 Categorize       — cycleCategoryByKey, validateExport
§2.5 Settings         — isValidLast4, formatAccountKey, exportAccountsJSON, importAccountsJSON
Shared — Import Pipeline  (§2.1 Load · §2.3 Categorize · §2.5 Settings)
                      — parseCSV, buildHeaderMap, validateImport, parseTransaction,
                        deduplicateTransactions
Shared — Search & Sort    (§2.2 Budget · §2.3 Categorize)
                      — sortByDateDesc, sortByDateAsc, filterBySearch
Shared — Export           (§2.1 Load · §2.3 Categorize)
                      — toCSV
```

When adding tests for a new feature, insert the suite in the matching section.

### Naming Conventions

| Layer | Convention | Enforced by |
|---|---|---|
| E2E `test.describe` label | Must exactly match the `#### Feature Name` heading in the mapped design.md section | `check-coverage.js` — bidirectional |
| Unit `suite()` name | Must exactly match a function name listed in design.md `## 4. Library Functions` | `check-coverage.js` — suite→design only |
| `tests.html` section banner | `// ══ §X.Y Name ══` matching the `### X.Y Name` heading | Convention only (not enforced) |

## Commit Discipline

Pure refactors must always land in a **separate commit** before feature changes. Never mix a refactor with a feature in the same commit.

**Before every commit, push, PR, or merge:** Run `/tests` (`npm test`) and confirm **all** unit tests, Playwright E2E tests, and coverage checks pass for both `finance-tracker` and `investment-tracker`. Never commit, push, or merge with a failing test suite.

## E2E Testing — Playwright

E2E tests live in `e2e/*.spec.js`. Each `test.describe` label uses a plain feature name (no numbers) matching the `#### Feature Name` sub-heading in the corresponding `docs/design.md` section:

| Spec file | design.md section |
|-----------|-------------------|
| `load.spec.js` | `### 2.1 Load` |
| `budget.spec.js` | `### 2.2 Budget` |
| `categorize.spec.js` | `### 2.3 Categorize` |
| `settings.spec.js` | `### 2.5 Settings` |

**When adding or changing a feature, add/update both the `#### Feature Name` heading in `docs/design.md` and the matching `test.describe` block in the spec file in the same commit.**

Run coverage check: `node e2e/check-coverage.js`
Run all tests: `/tests`
