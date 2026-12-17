# Feature Brief: rest-timer-drop-exercise-name

Remove the exercise name, and the run's copy of the exercise id, from the rest timer's state.

## Context
Written by Herald (Feature Brief Mode) during `/quest-forge rest-timer-drop-exercise-name`.
Backlog entry: `docs/feature-backlog.md`, **rest-timer-drop-exercise-name** (low priority, from
Warden note 3 on `rest-timer-bar-compact`). An internal cleanup with no user-visible change; the
Quest Brief's app-level criteria do not change.

`rest-timer-countdown` put the exercise into the timer state so the bar's label could say
`Rest for <exercise name>`, and, while running or after the end, name "the exercise the run was
started for" (its Scope items 1 and 2). `rest-timer-bar-compact` removed that label and, in its
Out of scope, deliberately kept the state as it was. Verified in code on this branch:

- `lib/domain/restTimer.ts`: `RestIdleState` `ready` is `{ kind, exerciseId, exerciseName,
  restSec }` and `no-rest` is `{ kind, exerciseId, exerciseName }`. `restIdleState` takes
  `Pick<SessionExercise, "done" | "exerciseId" | "exerciseName" | "restSec">[]` and copies
  `exerciseName` into both. `RestTimerState` `running` and `over` both extend
  `interface RunTarget { exerciseId; exerciseName }`; `startRest` copies both fields from the
  idle state and `tickRest` copies both from the run into `over`.
- Readers: none. `exerciseName` is never read from a rest timer state anywhere. `exerciseId` is
  read only from the idle state, by `restIdleExerciseId` (used by `hooks/useRestTimer.ts` for
  `currentId`). The run's `exerciseId` in `running` / `over` is only ever copied, never read:
  "Rest over" goes stale through `over.currentId` (`isRestOverStale`), the beep keys on
  `endsAt` (`hooks/useRestBeep.ts`), the wake lock on `phase` and `endsAt`
  (`hooks/useWakeLock.ts`, `shouldHoldWakeLock`). `components/RestTimerBar.tsx` reads only
  `phase`, `idle.kind` and `seconds`.
- `components/RestTimerBar.tsx`: `RestTimerBarProps.exercises` repeats the same four-field
  `Pick`; its only caller, `components/SessionEditorView.tsx`, passes `session.exercises`.
- Nothing is persisted: `useRestTimer` keeps the state in React state and "writes nothing"
  (ADR 0009); no `lib/db` module, store or migration mentions any rest timer type.

Unrelated `exerciseName` fields stay as they are: the session entry snapshot
(`lib/domain/workoutSession.ts`, ADR 0010), history, finish summary lines, form items and the
session list's action labels.

Likely modules: `lib/domain/restTimer.ts`, `components/RestTimerBar.tsx`, and the four test
files listed in criterion 4. `hooks/useRestTimer.ts`, `hooks/useWakeLock.ts`,
`hooks/useRestBeep.ts` and `components/SessionEditorView.tsx` need no code change.

## Scope
1. **Idle state without the name.** `RestIdleState` becomes `{ kind: "ready"; exerciseId;
   restSec }`, `{ kind: "no-rest"; exerciseId }` or `{ kind: "all-done" }`. `restIdleState` no
   longer reads or copies the name. `restIdleExerciseId` is unchanged.
2. **Run state without the exercise.** `running` becomes `{ phase: "running"; endsAt; restSec }`
   and `over` becomes `{ phase: "over"; currentId }`. `RunTarget` is removed. `startRest` and
   `tickRest` stop copying `exerciseId` and `exerciseName`; their rules (start only when
   `ready`, end at zero, record `currentId`) are unchanged.
3. **Narrower inputs.** The `Pick` taken by `restIdleState` and by
   `RestTimerBarProps.exercises` becomes `"done" | "exerciseId" | "restSec"`. Callers that pass
   full session entries (`SessionEditorView`) keep compiling unchanged.
4. **No behaviour change.** Everything the bar shows and does, in every state, the beep, the
   wake lock and their notices stay exactly as they are.
5. **Docs.** `docs/codemap.md` and `docs/architecture.md` need no change (neither lists the
   state's fields; `architecture.md` line 163 is the session entry's snapshot). The approved
   `rest-timer-countdown` Brief (Scope item 1, "its `exerciseId`, name and `restSec`") is not
   rewritten; this Brief supersedes that wording.

## Out of scope
- Any `exerciseName` outside the rest timer state (session entries, history, finish summary,
  forms, action labels, ADR 0010 snapshots).
- The idle state's `exerciseId`: it is read (`restIdleExerciseId` → `currentId`) and stays.
- Any change to what the bar renders, its styles, height or accessible names
  (`rest-timer-bar-compact` owns those), and to the beep or wake lock rules.
- Renaming functions or types, moving code between modules, or reworking `useRestTimer`.
- Stored data: there is none for the rest timer, so no migration and no deletion policy apply.

## Acceptance criteria
1. **Idle state shape.** `restIdleState([{ exerciseId: "a", exerciseName: "Name a", restSec: 90,
   done: false }])` equals exactly `{ kind: "ready", exerciseId: "a", restSec: 90 }` (`toEqual`,
   so a leftover `exerciseName` fails); with `restSec: 0` it equals exactly
   `{ kind: "no-rest", exerciseId: "a" }`; with every entry done or none, `{ kind: "all-done" }`.
2. **Run state shape.** From that `ready` state, `startRest(ready, 1000)` equals exactly
   `{ phase: "running", endsAt: 91_000, restSec: 90 }`, and `tickRest(running, 91_000, "b")`
   equals exactly `{ phase: "over", currentId: "b" }`. `isRestOverStale` on that `over` is
   `false` for `"b"` and `true` for `"a"` and `null`.
3. **Nothing left behind.** `exerciseName` and `RunTarget` appear nowhere in
   `lib/domain/restTimer.ts`, `hooks/useRestTimer.ts`, `hooks/useWakeLock.ts`,
   `hooks/useRestBeep.ts` or `components/RestTimerBar.tsx`. The two `Pick`s list exactly
   `"done" | "exerciseId" | "restSec"`. `npm run typecheck`, `npm run lint` and
   `npm run lint:deps` pass.
4. **Existing tests that change** (this feature changes the state shape `rest-timer-countdown`
   defined; these are the only test edits it justifies, and each one is required, because the
   old literal no longer type-checks or the old `toEqual` no longer matches):
   - `lib/domain/restTimer.test.ts`, `restIdleState` › "is ready for the first undone entry"
     and "moves on when the first entry is done": the expected object drops `exerciseName`.
   - same file, `restIdleState` › "is no-rest when the current rest is 0", and
     `restTimer boundaries` › "takes the first undone entry even when an earlier one is done
     out of order": the expected object drops `exerciseName`.
   - same file, `rest transitions` › "starts a run only when the current exercise has a
     rest": the expected `running` drops `exerciseId` and `exerciseName`.
   - same file, `rest transitions` › "keeps the run while time is left and ends it at zero,
     recording the current exercise": the expected `over` drops `exerciseId` and
     `exerciseName` and keeps `currentId: "b"`.
   - same file, `rest transitions` › "leaves idle and over states unchanged on a tick": the
     `over` literal drops `exerciseId` and `exerciseName` and keeps `currentId: "a"`.
   - `lib/domain/restTimer.wakeLock.test.ts`, fixtures `running` and `over` (used by
     `shouldHoldWakeLock` › "is true while running before the end and visible" and "is false at
     the end, when hidden, when idle and when over"): both drop `exerciseId` and
     `exerciseName`; `over` keeps `currentId`. No test body changes.
   - `hooks/useRestTimer.test.ts`, fixtures `READY` and `NO_REST`: drop `exerciseName`, keep
     `exerciseId: "bench"`. No test body changes.
   - `hooks/useWakeLock.test.ts`, the `running(endsAt)` helper: drops `exerciseId` and
     `exerciseName`. No test body changes.
   - `components/RestTimerBar.test.tsx`, `RestTimerBar lifecycle` › "shows no exercise name,
     even a very long one, and keeps the time and button": only how the long-named entry
     reaches the bar changes (it is built outside the inline `exercises` literal, so the
     narrowed prop type still accepts it). It still passes the same long `exerciseName`, and its
     four assertions (no `/A very long/`, no `/Rest for/`, timer `0:05`, `Start rest` present)
     stay exactly as they are.
5. **Tests that do not change.** Every other test in the repository passes unedited. In
   particular: the `entry` helper in `lib/domain/restTimer.test.ts` keeps its
   `exerciseName: \`Name ${id}\`` (so criterion 1's exact `toEqual` proves the name is not
   copied); the `exercises` constants in `components/RestTimerBar.test.tsx` and
   `components/RestTimerBar.beep.test.tsx` keep `exerciseName`; `hooks/useRestTimer.test.ts`
   › "clears Rest over when the idle exercise changes" keeps `{ ...READY, exerciseId: "squat" }`;
   and all `SessionScreen` / `SessionEditorView` rest timer tests are untouched.

## Edge cases
- The bar's real caller passes full session entries, names included: they are accepted and
  ignored (criterion 5's unchanged `exercises` constants cover it).
- `over` with `currentId: null` (every exercise done when the run ended) still goes stale only
  when the current id differs (`isRestOverStale(over, null)` stays `false` for such a state).
- Changing the current exercise while running still does not affect the run; only `over`
  compares `currentId` (unchanged `useRestTimer` tests cover it).
- No persisted state, so a reload mid-run behaves as today (the run is lost, ADR 0009).

## Open questions / assumptions

Resolved at the Herald Checkpoint (2026-12-17): both defaults were approved (the run's
`exerciseId` is removed too, and the two `Pick`s are narrowed).
1. **Assumption: the run's `exerciseId` goes too.** The backlog entry names only
   `exerciseName`, but `running.exerciseId` / `over.exerciseId` became dead for the same reason
   (they existed for the removed label) and sit in the same lines and the same tests, so no
   extra test file changes. Default: remove both (`RunTarget` goes). Alternative: keep
   `exerciseId` in `running` / `over` and drop only the name; criteria 2 and 4 then keep
   `exerciseId: "a"` / `"bench"` in those expectations and fixtures.
2. **Assumption: narrow the two `Pick`s.** Without the name, `exerciseName` in the inputs is
   dead; narrowing is what forces the single `RestTimerBar.test.tsx` setup change. Default:
   narrow. Alternative: keep the four-field `Pick`s and leave that test untouched.
