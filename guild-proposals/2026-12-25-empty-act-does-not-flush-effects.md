## Proposal: An empty `act` is not guaranteed to flush effects already scheduled

**Guild**: Testing/QA (stack profile `test-recipes.md`, "Effect cleanup")

**Context**: the recipe says to run `await act(async () => {})` after a `findBy*` or `waitFor`.
Those waits turn `act` off, so the effects of a render made during the wait are queued in React's
scheduler, and an empty `act` does not run that queue. On an idle machine it often works, because
the scheduler gets there first; that is timing, not a guarantee. With renders and effects
delayed by a probe, 11 tests that already had the empty `act` still failed.

**Proposed rule**: replace the recipe with:
- To assert that something appears, closes or gets focus, put that assertion in `waitFor`, or use
  `findBy*`.
- To assert that something never happens, first reach a state that proves the pending work ran,
  then assert outside `waitFor`, which would pass at once. Rendering `null` with Testing Library
  runs the pending effects (tested with React 19.3.1). Check with a mutation that the test can
  still fail: a delay probe finds only false failures.
- To act on something an effect sets up (a listener, a ref), wait for the setup before the event.
- With `setInterval` faked in Vitest, `waitFor` does not poll: it looks again only when the DOM
  changes, and its own interval counts in `vi.getTimerCount()`.

**Evidence**: storva, `/quest-forge load-sensitive-tests`, 2026-12-25. The 11 failures were
measured. The two reasons (scheduler queue, faked interval) come from reading the code of
`react-dom` and `@testing-library/dom`.

**Generalization test**: any Quest that tests React components with Testing Library has the same
waits, scheduler and `act`.

**Status**: open
