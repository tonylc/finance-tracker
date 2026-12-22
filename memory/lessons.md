# Lessons Learned

## Always Stop for BDD Phase 1 Approval — Including Bug Fixes
- **Date:** 2026-12-22
- **What happened:** On a follow-up bug report ("changing settings account page doesn't update current holdings"), I diagnosed the root cause and jumped straight into editing files and running tests without first presenting a Phase 1 plan + test specifications and waiting for explicit user approval.
- **Rule:** `CLAUDE.md`'s BDD Phase 1 gate applies to **every** feature and bug fix without exception — never let "autonomous bug fixing" override the requirement to present the plan + real unit/E2E test specs and stop for explicit approval before editing any files.
- **Guardrail:** Added `AGENTS.md` at the repo root so every future session automatically loads this pre-change gate.
