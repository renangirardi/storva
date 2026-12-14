## Proposal: Restore the time zone after a test that changes it
- **Guild**: Testing/QA, annex `test-techniques.md`
- **Logged by**: Sentinel, `/quest-forge workout-history` (storva)
- **Gap**: Tests that set `process.env.TZ` restore it with `delete process.env.TZ`. On
  Windows, Node then stays on the last zone set, so the zone leaks into later tests.
- **Proposed rule**: Save the zone resolved before the change
  (`process.env.TZ ?? Intl.DateTimeFormat().resolvedOptions().timeZone`) and set it
  back afterwards; never restore by deleting `TZ`.
- **Evidence**: storva `lib/domain/formatHistoryEntry.timeZone.test.ts` (fixed),
  `lib/domain/isSessionExpired.test.ts` (old pattern); a London zone leaked into the
  criterion 31 test on Windows.
- **Generalization test**: Yes. Any Quest whose tests depend on the time zone and run
  on Windows.
- **Status**: accepted — guildhall 0.1.45 (2026-12-14).
