## Proposal: Wait on the subject's own output, not on a parallel observer

**Guild**: Testing/QA

**Context**: a screen test had to assert that a message stays after a live
database read arrives. It subscribed a second `liveQuery` and waited for
that one. The library served it before the screen's own subscription, so the
assertion could run before the update reached the screen. With the code
broken on purpose, the test still passed in 3 of 15 runs.

**Proposed rule**: a test that needs to know an update was received waits on
the output of the code under test (its state, its rendered text), never on
a second subscription the test opens itself. When the screen shows nothing
new, assert at the level where the received value is visible, such as the
hook. Belongs in `test-techniques.md`, "Asserting that something is absent".

**Evidence**: storva, 2026-12-23, `unreadable-exercise-editing`, second
Warden pass. The replacement in `hooks/useExerciseEdit.test.tsx` failed in
15 of 15 runs with the code broken.

**Generalization test**: any project with reactive queries, event emitters
or sockets can have several subscribers with no guaranteed order.

**Status**: open
