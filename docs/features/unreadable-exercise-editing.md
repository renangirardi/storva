# Feature Brief: unreadable-exercise-editing

> Status: approved at the Herald Checkpoint, 2026-12-23.

Written by Herald (Feature Brief Mode). Backlog entry: `docs/feature-backlog.md`,
**unreadable-exercise-editing**, the second of three slices of `unreadable-exercise-records`.

## Title
Unreadable exercises when editing: the edit screen shows a damaged exercise as
`Unreadable exercise` with a Delete, and a damaged record no longer blocks saving other exercises.

## Context
The Quest Brief's "Plan" capability needs the exercise library to stay editable. After
`unreadable-exercise-list`, one damaged record can still break its own edit screen and stop every
other exercise from being saved.

**What exists today** (read in the code on 2026-12-23; nothing was run or reproduced):
- `lib/db/getExercise.ts` returns the record unchecked. In `EditExerciseScreen`, a null
  `measurement` throws while rendering. Other damage, such as a rest of -5, opens the form, and
  saving it repairs the record.
- `createExercise` and `updateExercise` compare the new name with every stored record. A `name`
  that is not text throws, so every create and edit shows `Couldn't save the exercise. Try again.`
  A damaged record with a valid name still reserves that name.
- `updateExercise` reads `measurement.kind` of the stored record, which throws if it was damaged
  after the form opened.
- `findMuscleGroupExerciseNames` does not throw on a damaged name, but the message then shows an
  empty name or `[object Object]`.
- `exerciseToFormValues` spreads `muscleGroupIds`, which throws for a number or an object. A
  repeated id opens the form, but `Save` then throws outside its error handling, so nothing
  is saved and no message shows.
- Already there to reuse: `classifyExerciseRecord`, `UnreadableExerciseItem`,
  `useUnreadableExerciseDelete`, `deleteUnreadableExercise` and `logUnreadableRecord`.

Modules it likely touches (`docs/codemap.md`, `exercise-management` and `exercise-muscle-groups`):
- `lib/db/`: `getExercise.ts`, `createExercise.ts`, `updateExercise.ts`,
  `findMuscleGroupExerciseNames.ts`;
- `lib/domain/validateExerciseForm.ts` (`exerciseToFormValues`);
- `hooks/useExercise.ts` and `hooks/useUnreadableExerciseDelete.ts`;
- `components/EditExerciseScreen.tsx`, `components/UnreadableExerciseItem.tsx`, and one new
  component for the edit screen's unreadable state.

**Size limits.** `EditExerciseScreen.tsx` is in `eslint-suppressions.json`, so neither the file nor
its function may grow: new logic goes elsewhere. `ExerciseForm.tsx`, `DeleteExerciseSection.tsx`
and `validateExerciseForm.test.ts` are listed too, and need no change. Not listed but near the
limit: `validateExerciseForm.ts`, `EditExerciseScreen.test.tsx` and `useUnreadableExerciseDelete`.

No schema, store, Dexie version or route changes, and no new module in `/lib`.

## Scope
1. **Same readability rule.** An exercise is readable or not exactly as `unreadable-exercise-list`
   scope item 2 defines, through `classifyExerciseRecord`. There is no second rule.
2. **Unreadable state on `/exercises/edit?id=`.** When the record can't be read, the screen shows,
   in place of the form:
   - `Unreadable exercise`;
   - the stored name as plain text, only if it passes `exerciseNameSchema`;
   - `storva can't read this exercise, so it can't be edited. Nothing has been deleted.`
   - a `Delete exercise` button with the existing delete icon and the accessible name
     `Delete exercise that can't be read`.

   There are no form fields and no `Save`. The page title and top navigation stay. The state does
   not wait for the muscle groups, and shows even if they fail to load. A database error still
   shows `Couldn't load this exercise. Reload storva to try again.`
3. **Delete from that state** follows `unreadable-exercise-list` scope item 7: the same blocker
   check, messages (with `It shows there as "Missing exercise".`), dialog, transaction and failure
   message. How it ends on this screen:
   - deleted, or already gone: go to `/exercises`, without showing `Exercise not found.` on the
     way, as deleting a readable exercise does today;
   - readable by now: nothing is deleted, the dialog closes, the screen stays and follows the
     database, so the form opens with the stored values.
4. **Changes while the screen is open.** The screen follows the database live:
   - damaged elsewhere: the unreadable state replaces the form, and text not saved is lost;
   - repaired elsewhere: the form replaces the unreadable state, with the stored values;
   - deleted elsewhere: `Exercise not found.`, as today.
5. **Save checks the record again.** Inside its transaction, `updateExercise` applies the rule to
   the stored record before anything else about it. If it can't be read, nothing is written and
   the screen shows the unreadable state, even if the live read has not caught up. The next live
   change replaces that state normally.
6. **Name checks on write.** `createExercise` and `updateExercise` compare the name with readable
   exercises only. A damaged record neither throws nor reserves its name, whatever its `name`
   holds. This matches the form's own check since `unreadable-exercise-list`.
7. **Muscle group delete.** An unreadable exercise whose `muscleGroupIds` is a list holding the
   group still blocks deleting that group. In the existing message it appears as
   `<name> (unreadable)` when its name passes `exerciseNameSchema`, otherwise as
   `Unreadable exercise`. There is one entry per exercise, and all entries are sorted together, A-Z
   by the text shown. The rest of the message is unchanged.
8. **Damaged `muscleGroupIds` in the form.** Anything that is not a list opens the form with no
   group checked. In a list, a repeated id counts once, and entries that match no group are
   ignored, as today. Saving with at least one group checked replaces the stored value.
9. **Focus.** When the unreadable state replaces an open form and focus would be lost with it,
   focus goes to the `Unreadable exercise` text. Focus elsewhere, such as on `Home`, does not move.
   Opening the screen moves no focus. Cancel and Escape return it to the delete button.
10. **Log.** The edit screen's read, the save and the name checks, and the muscle group check (for
    the exercises it names) use the existing `logUnreadableRecord`: one `warn`,
    `Exercise can't be read`, with `{ issuePaths }`, at most once per key per app run, shared with
    the list and the finish. Never stored values. Damage only in `muscleGroupIds` is not logged.

**Shared data.** `exercise-management` owns the `exercises` record, its ranges and its deletion
policy; `muscle-group-management` owns deleting a group. Both policies stay as they are.

## Out of scope
- **`unreadable-exercise-in-workouts`** owns the `Unreadable exercise` wording in workouts, and
  what Start and saving a workout say about one. `Missing exercise` stays until then.
- **`unreadable-muscle-group-records`** owns damaged `muscle_groups` records, which can still break
  the form's group picker and the muscle groups screen.
- **`unreadable-workout-records`** and **`unreadable-session-records`** own damaged records of
  those stores.
- **`data-export-import`** owns refusing damaged records on import.
- **`focus-on-unavailable-controls`** owns focus on a button that becomes `disabled`.
- `/exercises` itself (`unreadable-exercise-list`), the finish, and `/progress`.
- Repairing any damage other than `muscleGroupIds`, viewing raw data, keeping text typed before
  the record was damaged, or undo.

## Acceptance criteria
Fixture: `Squat` is a valid load exercise. Damaged records are written straight to IndexedDB, past
the schemas. "Null-measurement `Bench press`" is a valid `Bench press` with `measurement: null`.
Every other damaged record is a valid exercise except for the field named. `Tríceps` and `Peito`
are seeded muscle groups.

1. **The unreadable state. This changes `exercise-management`'s edit screen, which opened any
   stored record.** `/exercises/edit?id=` of null-measurement `Bench press`:
   - shows `Unreadable exercise`, `Bench press`, the explanation in scope item 2 and one button
     named `Delete exercise that can't be read`, with no text field and no `Save`;
   - does the same for `Bench press` with `defaultRestSec: -5` or `createdAt: "yesterday"`, which
     open the form today. With `name: {}` it shows no name;
   - still shows this state when the muscle groups fail to load;
   - for a record stored under the text key `"5"`, `?id=5` shows this state. When only the number
     key `5` is stored, `?id=5` shows `Exercise not found.`
2. **Delete from the edit screen.** For null-measurement `Bench press`:
   - the button opens `Delete "Bench press"? This can't be undone. Past workouts in your history
     keep showing it.` with focus on `Cancel`. `Cancel` deletes nothing and returns focus;
   - `Delete` removes that record only and goes to `/exercises` once, never showing
     `Exercise not found.` It does the same if the record was already gone;
   - used by the workout `Push day`, the button opens no dialog, deletes nothing and shows
     `This exercise is used by these workouts: Push day. Remove it from them first.` and then
     `It shows there as "Missing exercise".`;
   - if the record became readable while the dialog was open, `Delete` keeps it, closes the dialog
     and does not leave the screen. The form then opens with the stored values;
   - if the delete fails, the record stays and `Couldn't delete the exercise. Try again.` shows.
3. **Changed while the form is open.** With the form open for a valid `Bench press`, focus in
   `Name`, and `Incline press` typed there:
   - when another window sets `measurement: null`, the unreadable state replaces the form, with
     focus on `Unreadable exercise`. With focus on the `Home` link instead, focus stays there;
   - when the damage has not reached this window yet, `Save` writes nothing, does not leave the
     screen, and shows the unreadable state with focus on `Unreadable exercise`. This also holds
     for `defaultRestSec: -5`, which a save would repair today;
   - when another window then repairs the record, the form returns with the name `Bench press`.
4. **Saving beside a damaged exercise. This changes `exercise-management`'s unique names: only
   readable exercises count.**
   - With an exercise whose `name` is `{}` stored, creating `Squat` saves it, and so does renaming
     an existing `Squat` to `Front squat`. The damaged record is unchanged.
   - With null-measurement `Bench press` stored, creating `Bench press` saves it. The library then
     holds both, and `/exercises` shows one normal row and one unreadable item.
   - With a readable `Bench press` stored as well, creating `BENCH PRESS` still shows
     `An exercise with this name already exists.` and writes nothing.
5. **Muscle groups.**
   - `Tríceps` is linked to a valid `Dips`, to null-measurement `Bench press` and to an exercise
     with `name: {}`. `Delete Tríceps` opens no dialog, deletes nothing and shows `This muscle
     group is used by these exercises: Bench press (unreadable), Dips, Unreadable exercise. Remove
     it from them first.` The same text shows if they were linked while the dialog was open.
   - A valid `Bench press` with `muscleGroupIds` of `5`, `{}` or `true` opens the edit form with
     its values and no group checked. `Save` shows `Choose at least one muscle group.` After
     checking `Peito`, `Save` stores a list with only `Peito`'s id and goes to `/exercises`.
   - With `Peito`'s id stored twice, the form opens with `Peito` checked. `Save` stores it once
     and goes to `/exercises`.
6. **Log, existing tests and quality.**
   - Opening the edit screen of null-measurement `Bench press`, then `/exercises`, in one app run
     logs one `warn`, `Exercise can't be read`, with `issuePaths` `["measurement"]` and neither
     the name nor the id. An exercise damaged only in `muscleGroupIds` logs nothing.
   - Only the test changes under "Authorised test changes" are made.
   - The new state passes the existing `vitest-axe` check, also with the dialog open and with the
     blocked messages. Its buttons are at least `sizing.touchTarget` tall, a long name wraps, and
     styles come from `styles/`.
   - `eslint-suppressions.json` gets no new entry or higher count, and no file listed in it grows.

### Authorised test changes
- **`components/WorkoutList.unreadable-exercise.test.tsx`, lines 147-186**, the `describe`
  `the exercise form's name check beside an unreadable exercise`. Both tests assert the behaviour
  criterion 4 replaces:
  - 165-175, `still refuses its name, from the write`: the save now succeeds, so 171-174 assert
    that it goes to `/exercises` and 2 exercises are stored;
  - 177-185, `cannot save while a stored name is not text`: the same change at 183-184;
  - the helper `saveExercise` (148-163) no longer waits for an alert (161-162), and both titles
    say what now happens. The damaged records and the typed names stay.
- **`lib/db/getExercise.test.ts`, line 15**, and **`hooks/useExercise.test.ts`, lines 25 and 55**:
  the found exercise may be expected in the classified form,
  `{ readable: true, exercise: bench }`, instead of `bench` alone. That it is returned exactly as
  stored stays asserted. The `undefined` and `loading` assertions stay.

No other existing assertion changes. In particular `exerciseMuscleGroupsStorage.test.ts` keeps
`exerciseNames` as a list of texts and `[]` for no link. If another existing test fails, Artificer
reports it instead of changing it.

## Edge cases
- **Unknown, empty, missing or repeated `id`.** As today: `Exercise not found.` for the first
  three; the first value counts when it is repeated.
- **Non-string keys.** A URL `id` is always text, so an exercise under another key type can't be
  opened here. It is deleted from `/exercises`. An `id` of `5` never opens or deletes the number 5.
- **Nothing links here** for an unreadable exercise. The state is reached by a typed or old URL, or
  when the record is damaged while its screen is open.
- **Kind changed elsewhere, still readable.** `Save` shows `Exercise not found.`, as today.
- **After that `Exercise not found.`** (accepted by the developer, 2026-12-23):
  - damage and repair elsewhere, both before the next live read: the message stays until the user
    leaves the screen;
  - damage while the message shows: focus on the page body moves to `Unreadable exercise`, as if
    the form were still open.
- **Damaged while the `Delete exercise` dialog of the form is open.** The dialog goes with the form.
  If the damage has not reached this window yet, `Delete` still deletes, as today: the user asked
  for that exercise to go.
- **Repaired while the unreadable state's dialog is open.** The dialog goes and the form opens.
  Focus is not moved, as on a normal open.
- **Name used twice.** If the damaged `Bench press` is repaired after a new one was created, both
  stay. Saving either one asks for another name until one is renamed or deleted.
- **`name` damaged together with `muscleGroupIds`** is unreadable: delete only. With
  `muscleGroupIds` not a list, it links to no group and blocks no group delete.
- **Deleting the exercise that blocks a group** may itself be blocked by a workout. The usual
  message says so.
- **Several exercises without a usable name** in one group: `Unreadable exercise` is repeated, so
  the message shows how many there are.
- **Name with markup** (`<b>Squat</b>`) shows as plain text on the edit screen and in the message.
- **The database fails during a name check or a save.** `Couldn't save the exercise. Try again.`,
  as today. It is never treated as a damaged record.
- **Double tap on `Delete`.** One delete and one navigation (existing guard).

## Open questions / assumptions
Settled before this Brief (developer, 2026-12-23), not reopened: the split and its order; damage
only in `muscleGroupIds` stays usable and is repaired on save; any other damage is delete only,
even where the edit form could fix it today; `Missing exercise` stays in workouts for now.

Confirmed by the developer at the Herald Checkpoint on 2026-12-23 ("Aprovado"), each with the
recommended answer:

1. **Does a damaged exercise reserve its name?** *Chosen: no.* You can create `Bench press`
   again without deleting the damaged one first, and the form and the write agree.
   *Alternative:* yes, when its name is valid; the first authorised test change then falls away,
   and the form should check it too.
2. **Does a damaged exercise still block deleting its muscle group?** *Chosen: yes*, as every
   exercise does, so nothing linked disappears silently. The way out is to delete the exercise.
   *Alternative:* no, since that exercise can only be deleted anyway.
3. **How does that message name it?** *Chosen:* `Bench press (unreadable)`, or
   `Unreadable exercise` without a valid name, matching the section on `/exercises`, which explains
   it. *Alternative:* also add a sentence saying it can only be deleted, in Exercises.
4. **What happens to an open form when its record is damaged elsewhere?** *Chosen:* the
   unreadable state replaces it at once and typed text is lost, as when the record is deleted
   elsewhere. *Alternative:* keep the form until `Save`, which would then refuse.
5. **Where does focus go when that happens?** *Chosen:* to the `Unreadable exercise` text, so
   a screen reader announces it, unless focus is outside the form. *Alternative:* do not move
   focus, as with `Exercise not found.` today.
   Focus already on the page body when the damage arrives also moves there (developer, Artificer
   Checkpoint, 2026-12-23): a browser may drop focus to the body when `Save` is disabled.

Assumptions, confirmed at the same Checkpoint:
- **A repeated muscle group id is `muscleGroupIds` damage**, so the settled repair-on-save decision
  covers it. The backlog entry named only a number or an object.
- **Size check: one Artificer pass.** Six criteria, no new `/lib` module, one new component, no new
  screen.
