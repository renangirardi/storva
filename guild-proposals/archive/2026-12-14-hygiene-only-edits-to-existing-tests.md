## Proposal: Hygiene-only edits to existing tests
- **Guild**: Testing/QA, annex `regression.md`, "existing tests changed"
- **Logged by**: Warden, `/quest-forge workout-history` (storva)
- **Gap**: Any edit to a pre-existing test must cite a Feature Brief line. A fix that
  touches only setup or teardown (for example restoring the time zone correctly) and
  leaves every assertion unchanged has no Brief line to cite, so it can never be made
  inside a feature run.
- **Proposed rule**: Allow setup/teardown-only edits to existing tests in a separate
  `test:` commit with no Brief citation, when Warden confirms that no assertion
  changed.
- **Evidence**: storva `lib/domain/isSessionExpired.test.ts:9-16`; Warden finding 7.
  Second case (`/quest-forge ui-palette-refresh`, Warden F3): moving a local test
  helper into a shared `testing/` module, with no assertion changed, is the same
  kind of edit, and the rule should cover it too.
- **Generalization test**: Yes. Any Quest with a test suite.
- **Status**: accepted — guildhall 0.1.45 (2026-12-14).
