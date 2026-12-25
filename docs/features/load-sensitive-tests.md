# Feature Brief: load-sensitive-tests

> Status: approved by the developer at the Herald Checkpoint, 2026-12-25, with the defaults of
> questions 1-4 and 6-8, and backlog entries for the suspicions (a) and (b) of question 5.
> Later that day the developer accepted `MuscleGroupsScreen.test.tsx` (281) as failing under the
> probe only, and a sixth extra test (criterion 1 and "Test changes this Brief authorises").

## Context
Some tests fail now and then on a busy machine, and CI goes red although storva works. No
user-visible change: like `intermittent-effect-tests`, it supports the Quest Brief by making a red
run mean that the app is broken.

Measured 2026-12-25 on c224a82, with a temporary probe that makes React's renders and effects run
late, and with natural CPU load:
- **Class A, order.** 30 tests in 20 files assert before React has finished. All fail under the
  probe; how many could fail in CI is not known. At least two did.
- **Class B, no probe.** `BackupSection.lock.test.tsx` failed 1 of 6 runs under heavy load.
  `EditWorkoutScreen.unreadable-log.test.tsx` failed once before today, 0 of 7 now; cause unknown.
- **Class C, wait too short.** `HomeUnreadableWorkouts.inProgress.test.tsx` failed 1 of 6 runs
  under the same load: `findByRole` gave up after 1 s. Never seen in CI.

An empty `await act(async () => {})` is not enough: 11 of the 30 tests already run one and still
fail. Effects of a render made outside `act` wait in React's own scheduler, not in `act`'s queue.

Modules touched: tests in `components/` and `hooks/`, and helpers in `testing/`.

## Scope
Line numbers are those of c224a82.

1. **Wait for the result (22 tests).** The assertion goes inside `waitFor`, or `getBy` becomes
   `findBy`, as in `HomeUnreadableWorkouts.delete.test.tsx` (174):
   | File in `components/` | Lines | Waits for |
   | --- | --- | --- |
   | `ConfirmedDiscardButton.test.tsx` | 95, 148 (2 cases), 177 | dialog closed, message gone |
   | `DeleteExerciseSection.test.tsx` | 252 | dialog closed |
   | `EditExerciseScreen.test.tsx` | 295 | Delete gone |
   | `EditWorkoutScreen.test.tsx` | 333 | Delete gone |
   | `EditWorkoutScreen.unreadable-delete.test.tsx` | 181, 222 | dialog closed |
   | `ExerciseForm.test.tsx` | 590, 607 | field error, alert |
   | `HomeSessionSection.test.tsx` | 311 | focus |
   | `MuscleGroupsScreen.test.tsx` | 165, 263, 281 | focus, Cancel, focus |
   | `MuscleGroupsScreenInUse.test.tsx` | 66 | Delete in the open dialog |
   | `SessionScreen.progress-bar.test.tsx` | 241 | scroll padding |
   | `SessionScreen.restTimer.test.tsx` | 253 | scroll padding |
   | `SessionScreen.restTimerCompact.test.tsx` | 133 | scroll padding |
   | `SessionScreen.restTimerEdges.test.tsx` | 267 | scroll padding |
   | `SessionScreen.scroll-guards.test.tsx` | 204 | the button's new name |
   | `SessionScreen.wakeLockNotice.test.tsx` | 104 | notice text |

   In `scroll-guards`, the wait for the button goes before the two "no scroll" assertions
   (202-203), so they check the screen after the change and not before it.
2. **Settle first, then act or assert (5 tests).** These depend on something the DOM does not show,
   so a `waitFor` would pass at once or never:
   - `SessionScreen.restBeep.test.tsx` (177), `BackupImport.otherWindows.test.tsx` (88, 201) and
     `SessionScreen.restTimer.test.tsx` (241): the timer's interval must be cleared
     (`vi.getTimerCount()` is 0) before the clock moves or the test ends.
   - `SessionScreen.restTimer.test.tsx` (203): the timer must know that the last exercise is done
     before the clock moves.
3. **Set the scene in the right order (3 tests).** No wait on the failing line can fix these:
   - `HistoryEntriesPage.test.tsx` (109, already in a `waitFor`): the list's first effects must
     run before the pager link is clicked. Otherwise they use up the "focus on arrival" flag.
   - `useExportReminder.test.ts` (106): the hook's `visibilitychange` listener must exist before
     the page turns visible. Otherwise the event is lost.
   - `AppShell.closedDuringWork.test.tsx` (344): the simulated close must hit the write of the
     export date. Today it hits the first write to `meta`, which can be the storage check that
     AppShell saves at launch (`useStoragePersistence.ts`, 31).
4. **Class B.** `expectWorks("export")` in `testing/backupFlows.tsx` returns when the export has
   ended (both buttons available again), not when its message shows. Its first line, which checks
   at once that both are available, stays as it is.
5. **Class C.** `HomeUnreadableWorkouts.inProgress.test.tsx` alone gets `asyncUtilTimeout: 4000`
   and `testTimeout: 10000` (question 3).
6. **Unknown cause.** `EditWorkoutScreen.unreadable-log.test.tsx` is measured and not edited
   (criterion 4).
7. **Records.** At the end: `effect-flush-other-tests` and `home-loading-wait-in-tests` are `done`,
   delivered here; row 43 of `docs/conformance.md` says that its empty `act` was not enough.

**Test changes this Brief authorises.** The tests above and the helpers they call; one shared
helper in `testing/` for item 2 and 3; and any other test the probe shows failing for the same
reason, listed at the Checkpoint with its failure. More than five of those: stop and ask first.
In all of them:
- the expected values stay the same, and no assertion is removed or weakened;
- a wait may be added, a line may move after a wait, and an empty `act` it replaces may go;
- an assertion that something never happens stays outside `waitFor`, after the settled state;
- an event under test (a click, a clock move, `visibilitychange`) is never repeated in a wait.

## Out of scope
- Production code. Question 5 lists what reading it raised.
- Retries, skipped tests, `it.fails`, and fixed sleeps as a success condition.
- A global timeout (question 3).
- `scroll-test-teardown-order`, `platform-level-failure-tests` and `matching-test-files`: other
  test work, each with its own backlog entry.
- Editing `guilds/`. The recipe that recommends the empty `act` has a proposal in
  `guild-proposals/2026-12-25-empty-act-does-not-flush-effects.md`.

## Acceptance criteria
1. **Forced order.** Under the probe, in its wide form (insertions, removals, text) and its narrow
   form (insertions only), each of the 20 files passes 3 runs per form, and the full suite runs
   once per form. A test that still fails is named with the reason it is a probe artefact, and the
   developer accepts it by name. The probe changes timing only and is not committed.
2. **Same assertions.** The diff touches only what "Test changes this Brief authorises" allows and
   `docs/`, `guild-proposals/` and `.quest-progress.json`. The Checkpoint lists every test changed,
   with its Scope item. No test is added, removed, renamed or skipped.
3. **"Never happens" can still fail.** With the `clearInterval` in `hooks/useRestTimer.ts` (66)
   removed temporarily, the four interval tests of Scope item 2 (`restBeep` 177, `otherWindows` 88
   and 201, `restTimer` 241) fail. The change is reverted, and the results are reported.
4. **Natural load.** With 20 CPU loaders on 4 cores and three vitest processes at a time, the three
   Class B and C files run 30 times each. `BackupSection.lock` and
   `HomeUnreadableWorkouts.inProgress` pass all 30. For `EditWorkoutScreen.unreadable-log`, the
   number of failures and each message are reported: with a failure, the developer decides on the
   cause shown; with none, a `planned` backlog entry says "seen once, not reproduced in 37 runs".
5. **Normal suite.** 4799 passing, 3 expected fail, 0 failing, in 3 full runs in a row, one of them
   with coverage; every command that blocks CI passes.
6. **Records.** Scope item 7 is done, with the results of criteria 1 and 4 in the conformance row.

## Edge cases
- **Faked `setInterval`** (`SessionScreen.rest*`, `wakeLock*`, `BackupImport.otherWindows`,
  `AppShell.closedDuringWork`): Testing Library's `waitFor` polls with the faked interval, so it
  looks again only when the DOM changes. Its own interval also counts in `vi.getTimerCount()`, so
  a count of 0 can't be awaited inside it. `vi.waitFor` moves the faked clock at each check.
- **Later assertions in the same test.** A test stops at its first failure, so a fixed line can
  uncover the next one. It is part of the same test and is fixed too.
- **Two waits of 4 s** would pass the default 5 s test limit and hide which wait failed; that is
  why Scope item 5 raises both.
- **Slow, not wrong.** The probe adds 6 ms per DOM change, so a large list can use up a 1 s wait
  without any order problem. That is a probe artefact only if the test passes with a longer wait.

## Open questions / assumptions
1. **One feature or two.** Each part could ship alone, a signal to split under "Feature size".
   Default: keep it whole, because the edits are small, share one method and one set of
   measurements, and touch no production code. Alternative: Class A now, B and C as a second slice.
2. **Absorbing two entries.** Default: absorb both. `effect-flush-other-tests` is fully inside
   Class A. `home-loading-wait-in-tests` has another cause but the same symptom, and is one small
   edit. Alternative: leave the second one `planned` and drop Scope item 5.
3. **Longer waits (Class C).** `intermittent-effect-tests` ruled out timeout changes, because they
   can't fix an order problem. Here the wait itself is too short. Default: only in the one file
   that failed, as `testing/unreadableMuscleGroupFixtures.ts` already does for its own. A test
   that passes gets no slower. Alternatives: a global `asyncUtilTimeout` in `vitest.setup.ts`,
   which also covers files not seen failing, but at 4 s comes close to the 5 s test limit, so that
   limit should rise too; or no change, accepting a rare failure under very heavy load.
4. **The log test.** Default: measure, edit nothing, keep a backlog entry. Alternative: drop it
   and wait for the next failure.
5. **Possible app defects, by reading only.** Default: change nothing here. Alternative: a backlog
   entry for (a) and (b). Each needs an event within the instant before an effect runs:
   - (a) `useRestTimer.ts` (104-106, 78-91): if the rest ends in the instant after the current
     exercise changes, the old exercise is recorded and "Rest over" is cleared at once. The beep
     still plays.
   - (b) `useHistoryListFocus.ts` (31-36): a pager tap before the list's first effects run loses
     the focus move on the next page.
   - (c) A rest that ends in the instant the session leaves the screen can still beep (`restBeep`
     177, `otherWindows` 88 and 201). Harmless: the rest did end.
   - Not a defect: the second tap on Delete (`EditWorkoutScreen` 333, `EditExerciseScreen` 295).
     The button is on screen a moment longer, but its handler is off while busy, and the screen
     leaves in the same render that would turn it on again.
6. **How to flush without a DOM signal** is Sentinel's choice. One idea, from reading React's code
   and not tried: rendering any component inside `act`, or `rerender`, first runs all pending
   effects. For `useExportReminder`, waiting for the listener to be added is a direct signal.
7. **What 30 runs show.** At the measured rate of 1 in 6, code that still fails passes 30 runs
   about 0.4% of the time. That rate comes from only 6 runs. In CI the cause of past failures
   stays "likely" where it was not observed.
8. **The probe** is kept outside the repository, in the project files (`load-sensitive-tests/`),
   in both forms.
