## Proposal: Every code-writing Checkpoint runs every CI-blocking command

- **Guild**: Testing/QA, `guilds/testing-qa/regression.md` ("Reporting at the Checkpoint");
  Ops/Infra, "What blocks a deploy"
- **Logged by**: orchestrator, `/quest-forge rest-timer-beep` (storva), at Warden's
  suggestion and the developer's request
- **Gap**: The Checkpoint "Suite" block reports the test suite only. Nothing requires an agent
  that writes code or docs (Artificer, Sentinel) to run, and show, every other command CI
  blocks on: lint, `tsc --noEmit`, `prettier --check`, `guildhall check .` and the module
  boundary check. The developer approves a Checkpoint that looks green, and the failures
  surface at Warden's review or in PR CI, one or two steps later.
- **Proposed rule**: Before its Checkpoint, every agent that edited files runs each command
  in the CI matrix that blocks a merge and lists them in the Suite block with their exit
  status. A Checkpoint whose list is missing a blocking command, or shows a non-zero exit,
  cannot be approved as-is (same treatment as a regression). A repo script that runs the
  whole list (e.g. `npm run check:ci`) is the simplest way to keep the list in sync with CI.
- **Evidence**: storva, 2026-12-16: `history-pagination` (Sentinel's commit failed
  `max-lines` and Prettier; a second fix cycle) and `rest-timer-beep` (Warden found 6
  blocking failures across lint, `tsc`, Prettier and `guildhall check .` after both
  Checkpoints were approved; another fix cycle). See
  `process-gaps/2026-12-16-no-pre-commit-lint-or-format.md`. 2026-12-17:
  `rest-timer-wake-lock` (`docs/codemap.md` 156/150 lines and `docs/architecture.md` a line over
  100 characters; `guildhall check .` not run by Artificer or Sentinel; a fix cycle).
- **Generalization test**: Yes. Any Quest with a CI that blocks on more than tests (every
  `web-app` and `api` Quest under the Ops/Infra Guild) loses a fix cycle each time an agent's
  Checkpoint omits one of those commands.
- **Status**: accepted — guildhall 0.1.50, agent templates 0.1.23 (2026-12-20).
