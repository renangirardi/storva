# Feature Brief: intermittent-effect-tests

> Status: approved (Herald Checkpoint, 2026-12-22; all open-question defaults accepted).

## Context
Backlog entries **intermittent-effect-tests** and **test-timezone-restore**, from
`docs/conformance.md`, rows 43-44. No user-visible change: it supports the Quest Brief by
keeping CI trustworthy, since a red run on `main` should mean that the app is broken.

What the code shows (read 2026-12-22; no test was run for this Brief):
- `findBy*` and `waitFor` can resolve on a DOM change before React runs passive effects
  (`guilds/stack/test-recipes.md`, "Effect cleanup"). That is the **likely** cause of both
  failures. Neither has been reproduced on demand, so it is not proven.
- `components/SessionScreen.progress-bar.test.tsx` (239) expects `32px` right after
  `renderScreen()` waits for `Finish workout`. A `useEffect` in `SessionEditorView.tsx` (65)
  sets that padding.
- `components/DeleteExerciseSection.test.tsx` (243) expects no dialog right after
  `findByRole("alert")`. A `useEffect` in `ConfirmDialog.tsx` (51) closes the dialog.
- `lib/domain/isSessionExpired.test.ts` (14) deletes `TZ` to restore the zone. On Windows that
  keeps the last zone set.

Modules touched: tests in `components/` and `lib/domain/` only.

## Scope
1. **Progress bar tests.** `renderScreen()` in `SessionScreen.progress-bar.test.tsx` runs
   `await act(async () => {})` after its `findByRole`, as `SessionScreen.restTimer.test.tsx` (50)
   already does for the same padding.
2. **Delete exercise tests.** In "re-checks on confirm and blocks if a workout started using it
   while the dialog was open", the same flush runs between the `alert` assertion and the `dialog`
   assertion.
3. **Time zone.** `isSessionExpired.test.ts` reads
   `process.env.TZ ?? Intl.DateTimeFormat().resolvedOptions().timeZone` before each test, and
   sets `process.env.TZ` to that value after it. It never deletes `TZ`.
4. **Records.** When criteria 1-6 are met, `docs/conformance.md` rows 43-44 and their notes say
   done, with the results of criteria 3 and 4.

These are hygiene-only edits (`guilds/testing-qa/regression.md`), in their own `test:` commit.

## Out of scope
- Production code, including the effects in `ConfirmDialog.tsx` and `SessionEditorView.tsx`.
- Any change to an assertion, a test name, a timeout or a retry setting. Retries would hide the
  failure instead of removing its likely cause.
- The other tests in the two component files. Reading them found no other assertion with this
  race (see "Edge cases").
- The same pattern in other test files (question 3).
- `scroll-test-teardown-order`, `platform-level-failure-tests` and `matching-test-files`: other
  test work, each with its own backlog entry.

## Acceptance criteria
1. In `SessionScreen.progress-bar.test.tsx`, `renderScreen()` flushes effects after its
   `findByRole` and before it returns.
2. In `DeleteExerciseSection.test.tsx`, the "re-checks on confirm" test flushes effects after its
   `alert` assertion and before `queryByRole("dialog")`.
3. **Forced order.** With a temporary probe that delays passive effects past the DOM wait, each
   of the two tests fails without its flush, on the assertion at line 239 or 243 (numbers before
   the change), and passes with it. The probe is the same in both runs and is not committed. The
   Checkpoint shows the probe and the four results. If no probe can force the order, the
   Checkpoint says so, the cause stays "likely" in `docs/conformance.md`, and the developer
   decides whether criterion 4 is enough.
4. **Repeated runs.** After the change, each of the two component test files passes 100 separate
   `vitest run <file>` runs in a row, and the full suite passes 3 runs in a row with coverage
   (one of the failures was seen in a coverage run). The Checkpoint reports runs and failures.
   One failure in any of them fails this criterion.
5. `isSessionExpired.test.ts` contains no `delete process.env.TZ`, restores the zone as in Scope
   item 3, and passes with `TZ` unset and with `TZ=Asia/Tokyo` set for the command.
6. The only code files in the diff are the three test files (`docs/` and process records such as
   `.quest-progress.json` may change). No `expect` is added, removed or edited, and no test is
   added, removed, renamed or skipped. The full suite reports the baseline counts: 3431 passed,
   3 expected fail, 0 failing.

## Edge cases
- **Unmount** (progress bar test, 241-243): Testing Library runs `unmount()` inside `act`, which
  runs the cleanup before the assertion. No flush needed.
- **Padding removed** (253, 264, 279): already inside `waitFor`, which retries. Left as is.
- **Cancel and Escape** (delete test, 79-80 and 93-94): the handler closes the dialog
  synchronously inside the event's `act`, so its effects have run. No flush needed.
- **Blocked from the start** (182): the dialog never opened, so no effect is pending.
- **Clears the blocked message** (258-259): the message is removed in the render that opens the
  dialog, and the test waits for the dialog, which appears later. No flush needed.
- **`TZ` unset at the start**: after the first test it holds the resolved zone's name instead of
  being unset. That is the same zone, and it stays in this file's own process.

## Open questions / assumptions
1. **Both entries in one Brief.** Default: `test-timezone-restore` is delivered here, because
   its row says "Do it with 43" and it changes one setup block. It could ship alone, which is a
   signal to split under "Feature size". Alternative: drop Scope item 3 and criterion 5, and
   return that entry to `planned`.
2. **No new permanent test.** The existing tests are the regression tests. Criteria 1, 2, 5 and
   6 are checked on the diff, and 3 and 4 by reported runs. Alternative: a lint rule for this
   pattern, which would be a separate tooling feature.
3. **Same pattern elsewhere, not fixed here.** Found by a search and by reading, not by a
   failure; the list may be incomplete. Default: leave them and add a backlog entry if the
   developer agrees. Alternative: widen this Brief. Each asserts, after a DOM or mock wait, on
   something a passive effect does:
   - `ConfirmedDiscardButton.test.tsx` (95, 148): the dialog is closed.
   - `MuscleGroupsScreen.test.tsx` (165, 281): focus after a rename and after a delete.
   - `HomeSessionSection.test.tsx` (311): focus after a failed discard.
4. **100 runs** is a chosen count. A failure rate of 1 in 25, the rate the recipe quotes, would
   pass 100 runs about 2% of the time. The rate here is unknown and may be much lower, so
   criterion 4 supports criterion 3 and does not replace it.
5. **Probe method** is Sentinel's choice. One idea, not tried: block for about 10 ms inside the
   DOM insertion that the test waits for, so React yields before running its passive effects.
6. **Windows.** Linux restores the zone even after `delete`, so a Linux run can't show the fix
   for row 44. Default: accept it by reading the code against the recipe. Alternative: the
   developer runs the file once on Windows.
