# Feature Brief: unreadable-exercise-in-workouts

> Status: approved at the Herald Checkpoint, 2026-12-23.

Written by Herald (Feature Brief Mode). Backlog entry: `docs/feature-backlog.md`,
**unreadable-exercise-in-workouts**, the last of three slices of `unreadable-exercise-records`.

## Title
Unreadable exercises in workouts: `/workouts` and the workout form say `Unreadable exercise`, and
saving or starting a workout that has one is refused with a message that says why.

## Context
The Quest Brief's "Plan" and "Train" capabilities build workouts from exercises and start them.
After the two earlier slices a damaged exercise no longer breaks these screens, but they call it
`Missing exercise`, and Start only says that it failed.

**What exists today** (read in the code on 2026-12-23; nothing was run or reproduced):
- `/workouts`, both workout screens and Home use `useExerciseList`, which gives readable exercises
  only. A damaged exercise and a deleted one therefore look the same to them.
- `exerciseLabel` turns an exercise it doesn't get into `Missing exercise`. The badges and the
  row's accessible name on `/workouts` use it, and so do the form's rows, their buttons and the
  announcement after a move.
- `Save` in the form refuses such a row with `Remove the missing exercises before saving.`
- The write itself (`createWorkout`, `updateWorkout`) only checks that each exercise exists. If the
  damage came after the form's last read, the workout is saved with the damaged exercise.
- Start runs from Home only. `startWorkoutSession` reads the exercises itself, unchecked. A bad
  measurement, name or rest makes it throw, and Home shows `Couldn't start the workout. Try
  again.` If only the timestamps are bad, the workout starts.
- Once started, a session shows its own copy of each exercise's name. `/session`, Home's
  `Workout in progress` and history never read the exercise record to show it.
- Deleting a damaged exercise that a workout uses shows `It shows there as "Missing exercise".`
- With only damaged exercises in the library, the form's picker says `No exercises yet.`

Modules it likely touches (`docs/codemap.md`, `workout-management` and `workout-session` rows):
- `lib/domain/`: `resolveWorkoutItems.ts`, `formatWorkoutSummary.ts`, `validateWorkoutForm.ts`,
  `workout.ts` and `workoutSession.ts` (messages), `exerciseDeleteBlockers.ts`;
- `lib/db/`: `findMissingExerciseIds.ts`, `createWorkout.ts`, `updateWorkout.ts`,
  `startWorkoutSession.ts`;
- `components/`: `WorkoutList`, `WorkoutExerciseBadges`, `WorkoutForm`, `WorkoutItemRow`,
  `NewWorkoutScreen`, `EditWorkoutScreen`, `StartWorkoutSection`, `ExercisePicker`.

`classifyExerciseRecord`, `checkStoredExercise` and `useExerciseLibrary` are there to reuse.

**Size limits.** `WorkoutForm.tsx`, `WorkoutList.tsx`, `NewWorkoutScreen.tsx`,
`EditWorkoutScreen.tsx`, `StartWorkoutSection.tsx` and `ExercisePicker.tsx` are in
`eslint-suppressions.json`: none may end longer than it is now. New logic goes elsewhere, and a
line added there is made up for in the same file. `docs/codemap.md` (150 lines) and
`docs/architecture.md` (300) are full, so they are edited in place. No new style is needed.

No schema, store, Dexie version or route changes. At most one new module in `/lib`.

## Scope
1. **Same readability rule.** An exercise is readable or not exactly as `unreadable-exercise-list`
   scope item 2 defines, through `classifyExerciseRecord`. One damaged only in `muscleGroupIds` is
   readable: workouts show its name, and saving and starting work.
2. **Two labels.** For a workout item, the label is:
   - the exercise's name, when it is readable;
   - `Unreadable exercise`, when a record exists and can't be read;
   - `Missing exercise`, when no record exists, as today.

   The label never includes the damaged record's stored name.
3. **Where the label shows.**
   - `/workouts`, active and archived: the badge, in the dashed style of `Missing exercise`, and
     the row link's accessible name. The count is unchanged.
   - The workout form: the row's title, and the accessible names of `Sets`, `Move up`, `Move down`
     and `Remove`, and the announcement after a move. There is no defaults line. The row keeps its
     `Sets` value and all its buttons work.

   Labels follow the database live, as names do today.
4. **Saving from the form.** `Save` is refused while any row is missing or unreadable, with one
   message in the Exercises section. Focus goes to `Remove` of the first such row.

   | Rows in the form | Message |
   | --- | --- |
   | Missing only | `Remove the missing exercises before saving.` (unchanged) |
   | Unreadable only | `Remove the unreadable exercises before saving.` |
   | Both | `Remove the missing and unreadable exercises before saving.` |

5. **The write checks too.** Inside their transaction, `createWorkout` and `updateWorkout` apply
   the rule to every exercise of the workout. If one is missing or unreadable, nothing is written,
   and the form shows the message and focus of item 4 for what the write found, even if the live
   list has not caught up. The name checks still come first, as today.
6. **Start.** Inside its transaction, `startWorkoutSession` applies the rule to every exercise of
   the workout, after today's checks for a session in progress and a deleted workout. With an
   unreadable one, no session is created and the workout's row on Home shows
   `This workout has an unreadable exercise. Edit the workout before starting it.`
   - This includes an exercise with only bad timestamps, which starts today.
   - With both missing and unreadable exercises, the first in workout order picks the message.
   - It is a refusal, not a failure: `Starting a workout session failed` is not logged.
   - Home's rows show no warning before `Start` is tapped, as for a missing exercise.
7. **Delete hint.** When a workout blocks deleting an unreadable exercise, on `/exercises` and on
   its edit screen, the extra line becomes `It shows there as "Unreadable exercise".`
8. **Empty picker.** With no readable exercise, the picker says `No exercises to add.` instead of
   `No exercises yet.`, which is wrong when the library only holds damaged ones.
9. **Log.** The save and Start checks use the existing `logUnreadableRecord`: one `warn`,
   `Exercise can't be read`, with `{ issuePaths }`, at most once per key per app run, shared with
   the other readers. Never stored values.

**Shared data.** `exercise-management` owns the `exercises` record and its deletion policy, and
`workout-management` owns `workouts`. Neither changes. This feature never writes to `exercises`,
and never removes an item from a stored workout by itself.

## Out of scope
- **`unreadable-workout-records`** owns damaged `workouts` records everywhere, Start included. Here
  the workout itself is always valid.
- **`unreadable-session-records`** owns damaged `workout_sessions` records.
- **`unreadable-muscle-group-records`** owns damaged `muscle_groups` records.
- **`data-export-import`** owns refusing damaged records on import.
- **`focus-on-unavailable-controls`** owns focus on a button that becomes `disabled`.
- `/session`, history and the finish, which work from the session's own copy, and `/progress`,
  which keeps reading exercises as stored.
- `/exercises` and its edit screen, except the line in scope item 7.
- Repairing or deleting the exercise from a workout, removing all such rows at once, or a link from
  a row to `/exercises`.

## Acceptance criteria
Fixture: `Squat` is a valid load exercise. Damaged records are written straight to IndexedDB, past
the schemas. "Null-measurement `Bench press`" is a valid `Bench press` with `measurement: null`.
`Push day` is a valid workout with null-measurement `Bench press`, then `Squat`. A "deleted
exercise" is a valid `exerciseId` with no record.

1. **`/workouts`. This changes `unreadable-exercise-list` criterion 5, which said
   `Missing exercise`.**
   - The `Push day` row shows `2 exercises` and the badges `Unreadable exercise` (dashed border,
     muted text) and `Squat`. Its link is named `Push day 2 exercises · Unreadable exercise,
     Squat`. `Bench press` appears nowhere. The same holds when `Push day` is archived.
   - A workout of a deleted exercise, null-measurement `Bench press` and `Squat` shows
     `Missing exercise`, `Unreadable exercise`, `Squat`, in that order.
   - With `muscleGroupIds: "Peito"` as its only damage, the badge is `Bench press`, solid.
   - When the record is repaired while the screen is open, the badge becomes `Bench press`.
2. **The form's rows. This changes the same criterion.** The edit screen of `Push day`:
   - opens with `1. Unreadable exercise`, its stored `Sets` value and no defaults line. Its
     controls are named `Sets for Unreadable exercise`, `Move up, Unreadable exercise`,
     `Move down, Unreadable exercise` and `Remove Unreadable exercise`;
   - announces `Unreadable exercise moved to position 2 of 2.` after `Move down`;
   - on `/workouts/new`, with a valid `Bench press` and `Squat` added and `Sets` of `Bench press`
     changed to `5`, damaging `Bench press` in another window turns its row into
     `Unreadable exercise`, still with `5`. The typed name and the other row stay.
3. **Saving from the form.**
   - On the edit screen of `Push day`, `Save` shows `Remove the unreadable exercises before
     saving.`, focuses `Remove Unreadable exercise` and leaves the stored workout as it was, also
     when only the workout's name was changed.
   - After `Remove Unreadable exercise`, `Save` stores `Push day` with `Squat` only and goes to
     `/workouts`. The unreadable `Bench press` can then be deleted on `/exercises`.
   - With rows `Squat`, null-measurement `Bench press` and a deleted exercise, `Save` shows
     `Remove the missing and unreadable exercises before saving.` and focuses
     `Remove Unreadable exercise`. After removing that row, `Save` shows
     `Remove the missing exercises before saving.` and focuses `Remove Missing exercise`.
4. **Damage this window has not seen yet. This changes `unreadable-exercise-list`'s Edge case
   "Saving a workout damaged under it", which let the save pass.** With a valid `Bench press` in
   the form, then given `measurement: null` by a raw write that the live list does not see:
   - on `/workouts/new`, `Save` stores no workout, stays on the screen, shows
     `Remove the unreadable exercises before saving.` and focuses `Remove Bench press`;
   - on the edit screen, `Save` does the same and leaves the stored workout as it was, even with
     nothing changed in the form;
   - if another exercise was deleted the same way, the message is the one for both, and focus goes
     to the first of the two rows.
5. **Start. This changes `unreadable-exercise-list` criterion 5 and its Edge case "Starting such a
   workout".**
   - Home shows `2 exercises` for `Push day` and no message. `Start` creates no session, stays on
     Home and shows `This workout has an unreadable exercise. Edit the workout before starting
     it.` in that row. No `error` is logged.
   - The same happens when `Bench press` has, as its only damage, `name: ""`,
     `defaultRestSec: -5` or `createdAt: "yesterday"`. The last one starts today.
   - With `muscleGroupIds: "Peito"` as its only damage, the workout starts and opens `/session`.
   - A workout of null-measurement `Bench press`, then a deleted exercise, shows the message above.
     In the other order it shows the existing `This workout has a missing exercise. Edit the
     workout before starting it.`
   - A database error still shows `Couldn't start the workout. Try again.` and logs it.
   - With a workout already in progress, `Start` still opens it.
6. **Delete hint, picker, log and quality.**
   - Deleting null-measurement `Bench press` while `Push day` uses it is still blocked. After the
     existing workouts message it shows `It shows there as "Unreadable exercise".`, on `/exercises`
     and on the edit screen.
   - With null-measurement `Bench press` as the only exercise, the picker on the edit screen of
     `Push day` shows `No exercises to add.` It never offers an unreadable exercise.
   - Tapping `Start` twice on `Push day` in one app run logs one `warn`, `Exercise can't be read`,
     with `issuePaths` `["measurement"]` and neither the name nor the id. A save refused by the
     write (criterion 4) logs the same, once.
   - Only the test changes under "Authorised test changes" are made.
   - `/workouts`, the edit screen and Home pass the existing `vitest-axe` check with an unreadable
     exercise, with and without its message shown.
   - `eslint-suppressions.json` gets no new entry or higher count, and no file listed in it grows.

### Authorised test changes
Line numbers as of 4b8962a. Each changes a text only, unless it says more.
- **`components/WorkoutList.unreadable-exercise.test.tsx`**, the `describe` `Push day with an
  unreadable exercise (criterion 5)`:
  - 62, 73, 78, 80, 88 and 106: `Missing exercise` becomes `Unreadable exercise`, in titles and
    assertions;
  - 86: the message becomes `Remove the unreadable exercises before saving.`;
  - 139: the message becomes the one in criterion 5. That no session is created and nothing
    navigates stays asserted. The `console.error` spy at 127 may become a check that it is unused.
- **`It shows there as "Missing exercise".`** becomes `It shows there as "Unreadable exercise".` in
  `components/ExerciseList.unreadable-blocked.test.tsx` 27,
  `components/EditExerciseScreen.unreadable-delete.test.tsx` 165 and
  `lib/domain/exerciseDeleteBlockers.test.ts` 126.
- **`components/ExercisePicker.test.tsx` 125**: `No exercises yet.` becomes `No exercises to add.`

No other existing assertion changes. In particular, every test about a **deleted** exercise keeps
`Missing exercise` and its messages, and `createWorkout`, `updateWorkout`, `buildWorkoutSession`
and `startWorkoutSession` keep their exact results for one. If another existing test fails,
Artificer reports it instead of changing it.

## Edge cases
- **An exercise really named `Unreadable exercise` or `Missing exercise`.** It is an ordinary
  exercise: solid badge, defaults line, and it can be saved and started. No rule compares labels.
- **Workout with only the damaged exercise.** After `Remove`, `Save` shows
  `Add at least one exercise.` The user adds another exercise or deletes the workout.
- **Several unreadable exercises.** Each row and badge says `Unreadable exercise`, and their
  buttons share a name, as several missing ones do today. The row number tells them apart.
- **Repaired or deleted while the message shows.** The row's label follows at once. The message
  stays until the next `Save` or `Start`, as today.
- **Row label after criterion 4.** Until the live list catches up, the row still shows
  `Bench press`. Then it says `Unreadable exercise`.
- **Other errors at the same time.** An invalid name or `Sets` value still shows its own message.
  Focus order is unchanged: name, then exercises, then `Sets`.
- **Duplicate workout name and an unreadable exercise**, both found only by the write: the name
  message shows first, as today.
- **Damaged after the workout started.** The session goes on from its own copy. Its finish reports
  the exercise as `unreadable-exercise-at-finish` defines.
- **Editing the workout while it is in progress.** The rules above apply to the saved workout. The
  running session does not change.
- **Archiving, unarchiving or deleting** a workout with an unreadable exercise works as today: none
  of them reads the exercises.
- **`/workouts/new` with only unreadable exercises.** It still shows `You need at least one exercise
  to build a workout.` and `Go to exercises`, where the unreadable ones are listed. If the last
  readable one is damaged while the form is open, the form gives way to this, as for a delete.
- **Exercise keys that aren't text.** A valid workout can't refer to one: `exerciseId` is a UUID.
- **The exercises can't be loaded at all.** The existing failure messages show. A database error is
  never treated as an unreadable exercise.
- **Double tap on `Start` or `Save`.** One attempt at a time (existing guards).

## Open questions / assumptions
Settled before this Brief (developer, 2026-12-23), not reopened: the split and its order; the label
`Unreadable exercise`; saving and Start refuse; damage only in `muscleGroupIds` stays usable; any
other damage is delete only.

Confirmed by the developer at the Herald Checkpoint (2026-12-23), each with the chosen answer:

1. **Should Start also refuse an exercise with only bad timestamps, which starts today?**
   *Chosen: yes.* One rule everywhere, and its finish could not update that exercise's defaults
   anyway. *Alternative:* let it start, which needs a second rule just for Start.
2. **Show the stored name in workouts, as `Bench press (unreadable)`?** *Chosen: no*, only
   `Unreadable exercise`, as approved in the split. The delete hint can then quote one fixed label,
   and `/exercises` shows the name. *Alternative:* show it, as the muscle group message does. That
   makes it clearer which row to remove, but the hint in scope item 7 must change too.
3. **One combined message when a workout has both kinds?** *Chosen: yes* in the form, so one `Save`
   tells the whole story. Start names only the first, because its message sends the user to the
   form anyway. *Alternative:* name only the first kind in both places.
4. **Change the empty picker to `No exercises to add.`?** *Chosen: yes*, always. It is true with an
   empty library and with only damaged exercises, and the form needs no new input for it.
   *Alternative:* keep `No exercises yet.` when the library is really empty.
5. **Keep `You need at least one exercise to build a workout.` with only damaged ones?**
   *Chosen: yes.* Its link leads to the list that explains them. *Alternative:* a second text that
   mentions exercises that can't be read.

Assumptions:
- **Home shows no warning before `Start`.** `home-workout-exercise-count` decided this for missing
  exercises; the same applies here.
- **Size check: one Artificer pass.** Six criteria, at most one new `/lib` module, no new
  component or screen. The developer approved this slice as one.
- **Conformance.** With this feature done, the exercise part of `docs/conformance.md` row 2 is
  closed. The row stays open for `unreadable-workout-records` and `unreadable-session-records`.
