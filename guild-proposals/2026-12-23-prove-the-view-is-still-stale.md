## Proposal: Prove the client view is still stale when testing a write-side check

**Guild**: Testing/QA
**Context**: unreadable-exercise-in-workouts, criterion 4: the write must refuse a record damaged
after the screen's last read. The form's own validation shows the same message, so a test whose
view had caught up would pass without the write-side check ever running.
**Proposed rule**: a test of a server-side or storage-side check behind a cached or live view
changes the data past the view, then asserts on something visible that the view is still stale at
the moment of the refusal.
**Evidence**: storva, 2026-12-23
**Generalization test**: any Quest with a client cache or live query has a validation the client
runs and one the write repeats; a test can reach the wrong one in all of them.
**Status**: open
