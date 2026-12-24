# Feature Brief: unreadable-workout-editing

> Status: approved at the Herald Checkpoint on 2026-12-23, with both recommended answers.

Written by Herald (Feature Brief Mode). Backlog entry: `docs/feature-backlog.md`,
**unreadable-workout-editing**, the last of three slices of `unreadable-workout-records`.

## Title
Unreadable workouts when editing: the edit screen shows a damaged workout as `Unreadable workout`
with a Delete, and a damaged record no longer blocks saving other workouts.

## Context
The Quest Brief's "Plan" capability needs workouts to stay editable. `unreadable-workout-list` and
`unreadable-workout-start` (both done) covered the lists and `Start`. One damaged record can still
break its own edit screen and stop other workouts from being saved.

**What exists today** (read in the code on 2026-12-23 at 7a1e092; nothing was run or reproduced):
- `lib/db/getWorkout.ts` returns the record unchecked. In `EditWorkoutScreen`, missing `items`
  throws in `workoutToFormValues` while rendering. Other damage, such as a bad `createdAt`, opens
  the form.
- `createWorkout` and `updateWorkout` compare names with every stored record. A `name` that isn't
  text throws, so creating or renaming any workout shows `Couldn't save the workout. Try again.` A
  damaged record with a valid name still reserves it.
- The form's own name check already compares readable workouts only (`unreadable-workout-list`). It
  no longer throws, so the split proposal's finding about `WorkoutForm.tsx` is out of date.
- `updateWorkout` and `setWorkoutArchived` don't check the stored record. Archiving a damaged
  workout writes to it.
- Already there to reuse: `checkStoredWorkout`, `listWorkouts`, `UnreadableWorkoutItem`,
  `useUnreadableWorkoutDelete`, `deleteUnreadableWorkout` and `unreadableWorkoutDeleteLabel`.

The direct model is `unreadable-exercise-editing`: `useExerciseEdit`, `EditUnreadableExercise`, and
the `as` and `labelRef` props of `UnreadableExerciseItem`. Modules it likely touches
(`docs/codemap.md`, `workout-management` and `workout-archive` rows):
- `lib/db/`: `getWorkout.ts`, `createWorkout.ts`, `updateWorkout.ts`, `setWorkoutArchived.ts`;
- `hooks/`: `useWorkout.ts`, `useUnreadableWorkoutDelete.ts`, and one new hook for the edit screen;
- `components/`: `EditWorkoutScreen.tsx`, `WorkoutActionsSection.tsx`, `useArchiveWorkout.tsx`,
  `UnreadableWorkoutItem.tsx`, and one new component for the unreadable state.

**Size limits:**
- `EditWorkoutScreen.tsx`, `WorkoutForm.tsx` and `DeleteWorkoutSection.tsx` are in
  `eslint-suppressions.json` and may not grow. New logic goes elsewhere, and the last two need no
  change. If a file drops under its limit, its entry goes in the same change.
- `EditWorkoutScreen.test.tsx` and `WorkoutForm.test.tsx` are listed too: new tests go in new files.
- The function in `UnreadableWorkoutItem.tsx` is just under 50 lines, so a new prop needs a helper.
- `styles/controls.ts`, `docs/codemap.md` (150 of 150 lines) and `docs/architecture.md` (300 of 300)
  are full or nearly full. No new shared style is needed; edit the documents in place.

No schema, store, Dexie version or route changes, and no new module in `/lib`.

## Scope
1. **Same readability rule.** A workout is readable or not exactly as `unreadable-workout-list`
   scope item 1 defines. There is no second rule. So a workout whose only damage is `archivedAt`
   opens, saves and unarchives as today, and so does one with two items of the same item `id`.
2. **Unreadable state on `/workouts/edit?id=`.** When the record can't be read, the screen shows, in
   place of the form and its actions:
   - `Unreadable workout`;
   - the stored name as plain text, only if it passes `workoutNameSchema`;
   - `storva can't read this workout, so it can't be edited or started. Nothing has been deleted.`
   - a `Delete workout` button with the existing delete icon and the accessible name
     `Delete workout that can't be read`.

   There are no form fields, no `Save`, no `Archive workout`, and no note about a workout in
   progress or an archived one. The page title and top navigation stay. The state does not wait for
   the exercises, and shows even if they fail to load. A database error reading the workout still
   shows `Couldn't load this workout. Reload storva to try again.`
3. **Delete from that state** follows `unreadable-workout-list` scope item 6: the same in-progress
   block, dialog, transaction, failure message and log. How it ends on this screen:
   - deleted, or already gone: go to `/workouts` once, without showing `Workout not found.` on the
     way;
   - readable by now: nothing is deleted, the dialog closes, the screen stays and follows the
     database, so the form opens with the stored values.
4. **Changes while the screen is open.** The screen follows the database live:
   - damaged elsewhere: the unreadable state replaces the form, and changes not saved are lost;
   - repaired elsewhere: the form replaces the unreadable state, with the stored values;
   - deleted elsewhere: `Workout not found.`, as today.
5. **Save checks the record again.** Inside its transaction, `updateWorkout` applies the rule to the
   stored record before it checks the name or the exercises. If the record can't be read, nothing is
   written and the screen shows the unreadable state, even if the live read has not caught up. The
   next live change to the record replaces that state normally.
6. **Archive checks it too.** `setWorkoutArchived` does the same, for archiving and unarchiving, and
   before it compares the requested state. The result on screen is the one of item 5.
7. **Name checks on write.** `createWorkout` and `updateWorkout` compare the name with readable
   workouts only, archived ones included. A damaged record neither throws nor reserves its name,
   whatever its `name` holds. A new workout has no stored record of its own, so this is all that
   creating checks.
8. **Focus.** When the unreadable state replaces an open form and focus would be lost with it, or
   was already on the page body, focus goes to the `Unreadable workout` text. Focus elsewhere, such
   as on `Home`, does not move. Opening the screen moves no focus. Cancel, Escape, and a blocked or
   failed delete return it to the delete button.
9. **Log.** The edit screen's read, the save, the archive and the name checks log the existing
   `warn`, `Workout can't be read`, with `{ issuePaths }` only. It is at most once per key per app
   run, shared with the lists, the exercise delete and `Start`. A refused save or archive logs no
   `Saving a workout failed` or `Archiving a workout failed`.

**Shared data.** `workout-management` owns the `workouts` record, its ranges and its deletion
policy: blocked while its session is in progress, otherwise a permanent delete. `workout-archive`
owns `archivedAt`. This feature changes neither.

## Out of scope
- **`unreadable-session-records`** owns `workout_sessions` records with an unknown `status`.
- **`unreadable-muscle-group-records`** owns damaged `muscle_groups` records.
- **`data-export-import`** owns refusing damaged records on import.
- **`focus-on-unavailable-controls`** owns focus on a button that becomes `disabled`, including a
  blocked delete whose in-progress check is slow (accepted at the Sentinel Checkpoint).
- `/workouts`, Home and `Start` (`unreadable-workout-list`, `unreadable-workout-start`), and how the
  form shows an unreadable exercise (`unreadable-exercise-in-workouts`): nothing changes there.
- Repairing a damaged workout, viewing its raw data, keeping changes made before the record was
  damaged, or undo.

## Acceptance criteria
Fixture: `Bench press` and `Squat` are valid load exercises. `Push day` is a valid workout with
both, and `Legs` a valid one with `Squat`. "`Push day` without `items`" is that `Push day` with the
field removed. Every other damaged record is valid except for the field named. Damaged records are
written straight to IndexedDB, past the schemas.

1. **The unreadable state. This changes `workout-management`'s edit screen, which opened any stored
   record.** `/workouts/edit?id=` of `Push day` without `items`:
   - shows `Unreadable workout`, `Push day`, the explanation in scope item 2 and one button named
     `Delete workout that can't be read`, with no text field, `Save` or `Archive workout`;
   - does the same for `Push day` with `createdAt: "yesterday"` or with `plannedSets: 0` in its
     first item, which open the form today. With `name: {}` it shows no name;
   - still shows this state when the exercises fail to load;
   - for a record stored under the text key `"5"`, `?id=5` shows this state. When only the number
     key `5` is stored, `?id=5` shows `Workout not found.`

   `Push day` with `archivedAt: "garbage"` as only damage opens the form, with `Unarchive workout`.
2. **Delete from the edit screen.** For `Push day` without `items`:
   - the button opens `Delete "Push day"? This can't be undone. Past sessions of this workout stay
     in your history.` with focus on `Cancel`. `Cancel` and Escape delete nothing and return focus.
     With `name: {}` the text starts with `Delete the workout that can't be read?`;
   - `Delete` removes that record only and goes to `/workouts` exactly once, never showing
     `Workout not found.` It does the same if the record was already gone;
   - with its session in progress, the button opens no dialog, deletes nothing and shows `This
     workout is in progress. Finish or discard it first.` If the session starts while the dialog is
     open, `Delete` deletes nothing, closes the dialog and shows that message;
   - if the record became readable while the dialog was open, `Delete` keeps it, closes the dialog
     and does not leave the screen. The form then opens with the stored values;
   - if another window repairs or deletes the record while the dialog is open, the form or
     `Workout not found.` shows, and the screen does not go to `/workouts`;
   - if the delete fails, the record stays and `Couldn't delete the workout. Try again.` shows.
3. **Changed while the form is open.** With the form open for a valid `Push day`, focus in `Name`,
   and `Pull day` typed there:
   - when another window removes `items`, the unreadable state replaces the form, with focus on
     `Unreadable workout`. With focus on the `Home` link instead, focus stays there;
   - when the damage has not reached this window yet, `Save` writes nothing, does not leave the
     screen, and shows the unreadable state with focus on `Unreadable workout`. This also holds for
     `createdAt: "yesterday"`, with which a save works today;
   - if `Squat` is also unreadable, the same state shows and not the message about exercises;
   - when another window then repairs the record, the form returns with the name `Push day`.
4. **Archive. This changes `workout-archive` criterion 1, which wrote to any stored record.**
   - With the form open and `items` removed without this window knowing, `Archive workout` writes
     nothing (`archivedAt` and `updatedAt` stay as they were) and shows the unreadable state, with
     focus on `Unreadable workout` and no alert. `Unarchive workout` on an archived one does too.
   - `setWorkoutArchived` reports the record as unreadable also when it is already in the requested
     state.
   - With `archivedAt: "garbage"` as only damage, `Unarchive workout` still removes the field.
5. **Saving beside a damaged workout. This changes `workout-management`'s unique names (criterion
   12): only readable workouts count.**
   - With a workout whose `name` is `{}` stored, creating `Pull day` saves it, and so does renaming
     `Legs` to `Leg day`. The damaged record is unchanged.
   - With `Push day` without `items` stored, creating `Push day` saves it, and so does renaming
     `Legs` to `Push day`. `/workouts` then shows a normal row and an unreadable item, both named
     `Push day`.
   - With a readable `Push day` stored as well, active or archived, creating `PUSH DAY` still shows
     `A workout with this name already exists.` and writes nothing.
6. **Log, existing tests and quality.**
   - Opening the edit screen of `Push day` without `items`, then `/workouts`, in one app run logs
     one `warn`, `Workout can't be read`, with `issuePaths` `["items"]` and neither the name nor the
     id. A refused save or archive in that run logs nothing more, and no `error` line.
   - Only the test changes under "Changes to existing tests" are made.
   - The new state passes the existing `vitest-axe` check, also with the dialog open and with the
     blocked message. Its buttons are at least `sizing.touchTarget` tall, a long name wraps, and
     styles come from `styles/`.
   - `eslint-suppressions.json` gets no new entry or higher count, and no file listed in it grows.

### Changes to existing tests
**Authorised by the developer at the Herald Checkpoint on 2026-12-23.** Line numbers as of 7a1e092.
- **`components/NewWorkoutScreen.unreadable-workouts.test.tsx`**: two tests assert the behaviour
  that criterion 5 replaces. The damaged records and the typed names stay:
  - 43-55, `says the save failed when a stored name is not text`: the save now succeeds, so 50-54
    assert that it goes to `/workouts` and that 4 workouts are stored. The title says so;
  - 76-86, `still refuses the name of an unreadable workout`: the save now succeeds, so 84-85 assert
    that it goes to `/workouts` and that 3 workouts are stored. The title says so.
- **`lib/db/getWorkout.test.ts` 18** and **`hooks/useWorkout.test.ts` 34**: the found workout may be
  expected in the classified form, `{ readable: true, workout: legs }`, instead of `legs` alone.
  That it is returned exactly as stored stays asserted, and so do the `undefined` and `loading`
  assertions.

No other existing assertion was found that must change, by reading the tests that render the
workout forms or call these functions. In particular:
- `lib/db/setWorkoutArchived.test.ts` 112-128 and `EditWorkoutScreen.archive.failure.test.tsx`
  219-231 (malformed `archivedAt`) stay: that workout is readable;
- `EditWorkoutScreen.archive.failure.test.tsx` 123-135 stays: one archive is still one transaction;
- `hooks/useUnreadableWorkoutDelete.test.ts` counts the calls of `onGone`, so telling that callback
  how the delete ended breaks nothing.

If another existing test fails, Artificer reports it instead of changing it.

## Edge cases
- **Unknown, empty, missing or repeated `id`.** As today: `Workout not found.` for the first three;
  the first value counts when it is repeated.
- **Non-string keys.** A URL `id` is always text, so a workout under another key type can't be
  opened here. It is deleted from `/workouts` or Home. An `id` of `5` never opens or deletes the
  number 5.
- **Nothing links here** for an unreadable workout. The state is reached by a typed or old URL, or
  when the record is damaged while its screen is open.
- **Leaving with the dialog open.** `useUnreadableWorkoutDelete` also calls `onGone` when its item
  leaves the screen with the dialog open. Here that must neither count as a delete nor navigate a
  second time after one. Criterion 2 tests both.
- **A dialog of the form is open** (`Delete workout` or `Add exercises`) when the damage arrives. It
  goes with the form, and focus goes to `Unreadable workout`.
- **`Delete` in the form's own dialog, before the damage reaches this window.** It still deletes, as
  today: the user asked for that workout to go.
- **`Save` with an invalid form.** The form shows its own errors first, as today. The stored record
  is checked only once the form is valid.
- **A name whose damage has not reached this window.** The form's own check may still say `A workout
  with this name already exists.` Once the list catches up, `Save` works.
- **Repaired while the unreadable state's dialog is open.** The dialog goes and the form opens.
  Focus is not moved, as on a normal open.
- **Its session is in progress.** The session goes on, because it never reads the workout. The
  message of a blocked delete stays until the next tap, as on `/workouts`.
- **After `Workout not found.` on a save or archive**, if the record is stored again and damaged,
  the unreadable state shows. The message never carries over to another `id`.
- **Name used twice.** If the damaged `Push day` is repaired after a new one was created, both stay.
  Each can be saved with its name unchanged, as with two imported workouts today.
- **`items` damaged so that no exercise is known.** The state shows no exercises in any case.
- **Name with markup** (`<b>Push</b>`) shows as plain text.
- **The database fails during a save, a name check or an archive.** `Couldn't save the workout. Try
  again.`, `Couldn't archive the workout. Try again.` or `Couldn't unarchive the workout. Try
  again.`, as today. It is never treated as a damaged record.
- **Double tap** on `Delete`, `Save` or `Archive workout`: one attempt (existing guards).

## Open questions / assumptions
Settled on 2026-12-23 with the split, not reopened: only `archivedAt` damaged is usable; a workout
in progress blocks the delete; duplicate item ids aren't damage; repair means delete only; damaged
names aren't reserved.

Answered at the Herald Checkpoint on 2026-12-23: the recommended answer to both.

1. **Approve the changes to existing tests listed above?** *Recommended: yes.* Two assert the old
   name rule, and two only the shape of an internal result. *Alternative:* keep the last two as they
   are, with the check in new functions beside `getWorkout` and `useWorkout`. The first two can't
   stay, because damaged names aren't reserved.
2. **What does `Archive workout` show when the workout turns out to be damaged?** *Recommended:* the
   unreadable state at once, as `Save` does. Changes typed in the form are lost, but they could not
   be saved anyway. *Alternative:* keep the form and show `Couldn't archive the workout. Try
   again.`, although trying again can't help.

Assumptions, following `unreadable-exercise-editing`:
- An open form is replaced as soon as the damage arrives, and focus goes to `Unreadable workout`.
- A delete that finds the record already gone goes to `/workouts`, since the user wanted it gone.
- The unreadable state doesn't show `This workout is in progress. Changes apply the next time you
  start it.`, because no change can be made. A blocked delete says that it is in progress.
- **Size check: one Artificer pass.** Six criteria, no new `/lib` module, one new hook, one new
  component, no new screen.
