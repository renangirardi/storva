## Proposal: Force a timing window the test run never produces

**Guild**: Testing/QA

**Context**: update-banner-focus-clearance, criterion 4: the banner can show while finishing or
discarding still keeps the rest timer bar mounted. Through the real screen in jsdom the two were
never mounted together (3 probe runs), so tests of the end state passed against the old, faulty
bar. Holding the database call open after its real write made them fail against it.

**Proposed rule**: a test of an ordering or overlap defect asserts that the overlap is happening,
forcing it if the run does not produce it, and is seen failing against the code without the fix.

**Evidence**: storva, `/quest-forge update-banner-focus-clearance`, 2026-12-25.

**Generalization test**: any Quest with asynchronous writes and live views has windows that a
test run may close before the view is inspected.

**Status**: open
