## Proposal: An `act` flush that changes no assertion counts as test hygiene

- **Guild**: Testing/QA, `guilds/testing-qa/regression.md` ("Hygiene-only edits",
  "Reporting at the Checkpoint")
- **Logged by**: orchestrator, `/quest-forge rest-timer-wake-lock` (storva), at Warden's
  suggestion and the developer's request
- **Gap**: The hygiene clause covers setup, teardown and moving a helper. It does not say
  whether a timing sync inside a test body, such as `await act(async () => {})` after a
  `waitFor`, counts as hygiene when no assertion changes. React Testing Library's `waitFor`
  and `findBy*` resolve on a DOM change, before React flushes passive effects, so an
  assertion on an effect's cleanup (a cleared interval, a removed style) can race and fail
  intermittently under load.
- **Proposed rule**: Adding a flush of pending React work (`await act(async () => {})`, or
  waiting on a concrete settled signal) to an existing test is hygiene when it changes no
  assertion and sits in its own `test:` commit; the Checkpoint names it and Warden confirms
  no assertion changed. A test that asserts on an effect cleanup after an unmount or a
  `waitFor` flushes first.
- **Evidence**: storva, 2026-12-17: `rest-timer-wake-lock` (an intermittent pre-push failure in
  `SessionScreen.restBeep.test.tsx`, about 1 run in 25, traced to an interval cleared in an
  effect cleanup; fixed by flushes in three existing test files, assertions unchanged).
  2026-12-16: `rest-timer-countdown` (a flaky no-`console.error` check from the same race).
- **Generalization test**: Yes. Any React Quest tested with React Testing Library hits it
  once effects own timers, listeners or document styles.
- **Status**: accepted — guildhall 0.1.50 (2026-12-20).
