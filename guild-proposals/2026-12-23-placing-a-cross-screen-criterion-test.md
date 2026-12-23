## Proposal: Name and place a test whose criterion spans several screens

**Guild**: Testing/QA
**Context**: An acceptance criterion of `unreadable-exercise-list` follows one record through the
workout list, the workout edit screen, Home's Start list and the exercise list. Co-location
assumes one source file per test, and integration tests are listed under "Out of scope".
**Proposed rule**: A test for a criterion that spans several screens is co-located with the first
screen the criterion names, as `<Component>.<scenario>.test.tsx`, and renders each real screen.
**Evidence**: storva, 2026-12-23 (`WorkoutList.unreadable-exercise.test.tsx`).
**Generalization test**: Any Quest with a UI has criteria that cross screens, and each would need
the same answer on where the test lives and how it is found.
**Status**: open
