## Entry: No lint or format check before a commit

- **Logged by**: Warden, `/quest-forge history-pagination` (re-review after the first fix
  pass); logged by the orchestrator at the developer's request.
- **What was observed**: Sentinel's commit 7555d68 pushed a test file that fails both
  `eslint .` (`max-lines`, 314 of 300) and `prettier --check .`. Nothing stopped it:
  `.husky` has only `commit-msg` and `pre-push`, and `pre-push` runs `npm test` alone. Lint
  and format run only in CI on a pull request, so the failure surfaced one review later and
  cost a second fix cycle (Artificer, Sentinel, Warden). Sentinel's "Suite" step runs the
  tests but not lint or format.
- **Recurrence (2026-12-16, `/quest-forge rest-timer-beep`)**: before anything was committed,
  Warden's review found 6 blocking CI failures that the Artificer and Sentinel Checkpoints
  had passed: `max-lines` (369 of 300), `no-this-alias`, a `tsc --noEmit` TS7006 and a
  Prettier failure in Sentinel's new test files, and two `guildhall check .` size limits in
  Artificer's edits to `docs/codemap.md` and `docs/architecture.md`. The gap is wider than
  lint and format: typecheck and `guildhall check .` were not run before those Checkpoints
  either. It cost another full fix cycle. Logged by the orchestrator at the developer's
  request; see also the guild proposal
  `guild-proposals/2026-12-16-checkpoints-run-every-ci-blocking-command.md`.
- **Why it wasn't escalated as a Guild proposal**: the fix is either repo tooling (a
  pre-commit hook, e.g. `lint-staged` with eslint and prettier on staged files) or a change
  to what Sentinel's and Artificer's "Suite" step runs. Which one, and whether it becomes an
  Ops/Infra or Testing/QA rule, needs the developer's decision; a new dependency also goes
  through the Security Guild's dependency rule.
- **Suggested next step**: a small maintenance feature: add a `pre-commit` hook running
  `eslint` and `prettier --check` on staged files (or `npm run lint && npm run format:check`
  in `pre-push`), and have every agent that writes code run lint and format before its
  Checkpoint. Then consider a Guild proposal: "every agent run that edits code ends with the
  same lint and format checks CI runs".
- **Status**: reviewed 2026-12-16; backlog entry `pre-commit-lint-format`.
  2026-12-20: the agent-side rule is now Guild (guildhall 0.1.50, Testing/QA "Reporting at
  the Checkpoint"); the repo hook and a `check:ci` script are still this backlog entry.
  2026-12-27: resolved by `pre-commit-lint-format`: `.husky/pre-commit` runs ESLint and
  `prettier --check` on staged files, and `npm run check:ci` runs CI's commands.
