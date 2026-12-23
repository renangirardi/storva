# Feature Brief: unreadable-exercise-list

> Status: draft for the Herald Checkpoint, 2026-12-23. The split and Open questions 1-4 are
> confirmed; 5-9 are new.

Written by Herald (Feature Brief Mode). Backlog entry: `docs/feature-backlog.md`,
**unreadable-exercise-list**, the first of three slices of `unreadable-exercise-records`.

## Title
Unreadable exercises on `/exercises`: a damaged exercise record is listed as
`Unreadable exercise` with a Delete, and no longer breaks the screens that list exercises.

## Context
The Quest Brief's "Plan" capability starts from the exercise library. Today one damaged record
(from an import, old data or DevTools) can break the library and the workout forms.

**What exists today** (read in the code on 2026-12-23; nothing was run or reproduced):
- `lib/db/listExercises.ts` returns every record unchecked, A-Z. `hooks/useExerciseList.ts` gives
  it to `/exercises`, both exercise forms, both workout forms, `/workouts` and Home's Start list.
- A null `measurement` throws in `formatExerciseSummary`, so `/exercises` breaks. So do the
  workout forms, because `ExercisePicker` renders its rows even while closed.
- A missing `name` throws when `/exercises` is filtered and in the exercise form's name check. An
  object as `name` can't be rendered.
- `components/DeleteExerciseSection.tsx` is only on the edit screen. `deleteExercise` and
  `findExerciseDeleteBlockers` work by key and never read the exercise's fields.
- `logUnreadableSession` already logs `Exercise can't be read`, for the finish only.
- The closest precedents are history's `Unreadable workout`, and Home's sections for a workout in
  progress that can't be read.

Modules it likely touches (`docs/codemap.md`, `exercise-management` row):
- one new pure module in `lib/domain/` (the check);
- `lib/db/listExercises.ts` and `lib/db/deleteExercise.ts`, extended in place;
- `components/ExerciseList.tsx` and one new component for the unreadable section;
- `lib/db/logUnreadableSession.ts` and its callers (rename).

No schema, store, Dexie version or route changes.

## Scope
1. **Rename first**, in its own commit with no behaviour change. `logUnreadableSession` becomes
   `logUnreadableRecord`: the file, function, comment, test file, and the imports and calls in
   `finishSessionRecord`, `getHistoryEntry`, `getInProgressSessions`, `listHistoryEntries` and
   `readTrainingFrequencyInputs` (all in `lib/db/`). Messages and record types stay.
2. **Readability rule.** An exercise is readable when it passes `exerciseSchema` with
   `muscleGroupIds` left out of the check. Any other failure makes it unreadable, including a bad
   `id`, `createdAt` or `updatedAt`. The check is pure, takes one record and never throws.
   - A record whose only damage is `muscleGroupIds` is readable: a normal row, shown with
     `No muscle groups`.
   - This differs from the finish, which checks the **whole** record, `muscleGroupIds` included
     (`unreadable-exercise-at-finish`, Open question 8). That rule is not changed.
3. **What readers of the list receive.** `listExercises` and `useExerciseList` keep their return
   type and order, but hold readable exercises only, each exactly as stored. `/exercises` also
   gets the unreadable ones, from the same live read. A database error still fails the whole
   read; it is never shown as an unreadable exercise. Effects per screen:

   | Screen | With an unreadable exercise |
   | --- | --- |
   | Exercise picker | Not offered |
   | Exercise form, name check on `Save` | Its name is not compared (see Edge cases) |
   | `/workouts` row | Badge and accessible name say `Missing exercise`; count unchanged |
   | Workout form row | `Missing exercise`, no defaults line; `Remove` works |
   | Home's Start list | Same rows and counts as today |

4. **Section on `/exercises`.** When at least one exercise is unreadable, a section with the `h2`
   `Unreadable exercises` comes first, above `Filter exercises`. Each item shows:
   - `Unreadable exercise`;
   - the stored name as plain text, only if it passes `exerciseNameSchema`. No other stored value
     is shown;
   - `storva can't read this exercise, so it can't be edited. Nothing has been deleted.`
   - a `Delete exercise` button with the existing delete icon. There is no link and no row icon.

   Items with a usable name come first, A-Z; the others follow. Ties and unnamed items are in
   primary-key order. The filter never hides or matches this section.
5. **Telling several apart.** The button's accessible name is
   `Delete exercise that can't be read`, plus `, <i> of <n>` when there is more than one.
6. **Rest of the screen.** With no readable exercise but at least one unreadable, there is no
   filter, and `No other exercises.` shows below the section. `No exercises yet.` shows only when
   the store is empty.
7. **Delete** follows `Delete exercise` on the edit screen, inside the item:
   - It checks blockers first. If blocked, no dialog opens and the existing messages show in the
     item as `role="alert"`. After the workouts message comes one more line,
     `It shows there as "Missing exercise".`
   - Otherwise `ConfirmDialog` opens, focus on `Cancel`, with `Delete` / `Cancel`. The text is the
     existing `Delete "<name>"? This can't be undone. Past workouts in your history keep showing
     it.` Without a usable name it starts with `Delete the exercise that can't be read?` instead.
   - `Delete` uses the stored key, never converted to text, so any key type works. One transaction
     checks again that the record exists, is still unreadable and is not blocked. If it is gone or
     now readable, nothing is deleted, the dialog closes and the list follows the database.
   - A failure keeps the record and shows `Couldn't delete the exercise. Try again.`
8. **Focus.** Cancel and Escape return focus to that item's button. After a delete, once the item
   is gone, focus goes to the first of these on screen: the `Unreadable exercises` heading,
   `Filter exercises`, `No exercises yet.`
9. **Log.** Reading the list logs one `warn`, `Exercise can't be read`, per unreadable exercise,
   with `{ issuePaths }`: schema paths from the rule in item 2, never stored values. It is at most
   once per key per app run, shared with the finish. An exercise whose only damage is
   `muscleGroupIds` is not logged here.

**Shared data.** `exercise-management` owns the `exercises` record, its ranges and its deletion
policy: blocked while a workout or the workout in progress uses it, otherwise a permanent delete.
All of that applies here. `unreadable-exercise-editing` and `unreadable-exercise-in-workouts`
reuse the rule in item 2.

## Out of scope
- **`unreadable-exercise-editing`** owns:
  - `/exercises/edit?id=` of an unreadable exercise;
  - the name checks inside `createExercise` and `updateExercise`;
  - a damaged exercise name in the muscle group "used by these exercises" message;
  - a `muscleGroupIds` that can't be spread, which throws when the edit form opens.
- **`unreadable-exercise-in-workouts`** owns the `Unreadable exercise` wording in workouts, and
  what Start and saving a workout say about one.
- **`unreadable-workout-records`**, **`unreadable-session-records`** and
  **`unreadable-muscle-group-records`** own damaged records of those stores.
- **`data-export-import`** owns refusing damaged records on import.
- **`exercise-list-long-name-wrap`** owns wrapping in normal rows. The new section wraps names.
- **`focus-on-unavailable-controls`** owns focus on a button that becomes `disabled`.
- The finish and its summary (`unreadable-exercise-at-finish`), and `/progress`, which keeps
  reading exercises as stored so its figures don't change.
- Repairing a damaged exercise, viewing its raw data, bulk delete, or undo.

## Acceptance criteria
Fixture: `Squat` is a valid load exercise. Damaged records are written straight to IndexedDB, past
the schemas. "Null-measurement `Bench press`" is a valid `Bench press` with `measurement: null`.

1. **Readability rule. This changes `exercise-management`'s "one row per exercise".** Unit tests
   of the pure check cover each row, starting from a valid `Bench press`. None throws.

   | Damage | Result | `issuePaths` |
   | --- | --- | --- |
   | None, no `muscleGroupIds`, or an extra unknown field | Readable | none |
   | `muscleGroupIds` is `"Peito"`, `5` or `[1, null]` | Readable | none |
   | `measurement: null` | Unreadable | `measurement` |
   | `name` missing, `""`, or 61 characters | Unreadable | `name` |
   | `defaultRestSec: -5` | Unreadable | `defaultRestSec` |
   | `createdAt: "yesterday"` | Unreadable | `createdAt` |
   | `id: 5` | Unreadable | `id` |
   | `name: ""` and `muscleGroupIds: "Peito"` | Unreadable | `name` only |

2. **The list.** With `Squat`, null-measurement `Bench press` and an exercise whose `name` is
   `{}`, `/exercises`:
   - shows the `Unreadable exercises` section before `Filter exercises`, with two items. The first
     shows `Bench press`; the second shows no name;
   - names the buttons `Delete exercise that can't be read, 1 of 2` and `…, 2 of 2`;
   - lists only `Squat` as a normal row. Filtering by `bench` shows
     `No exercises match "bench".` and keeps both unreadable items.

   With only null-measurement `Bench press` stored, it shows the section, `No other exercises.`,
   no filter and no `No exercises yet.`, and the button is `Delete exercise that can't be read`.
3. **Delete.** From the first state of criterion 2:
   - the first button opens `Delete "Bench press"? This can't be undone. Past workouts in your
     history keep showing it.` with focus on `Cancel`. `Cancel` deletes nothing and returns focus
     to the button;
   - `Delete` removes that record only, and focus goes to the `Unreadable exercises` heading;
   - the item left asks `Delete the exercise that can't be read? This can't be undone. Past
     workouts in your history keep showing it.` Deleting it removes the section, and focus goes to
     `Filter exercises`;
   - deleting the only exercise shows `No exercises yet.` with focus on it;
   - with otherwise valid records under the keys `5` and `"5"`, deleting the item for `5` leaves
     the record under `"5"`.
4. **Blocked, changed or failed delete.** For null-measurement `Bench press`:
   - used by the workout `Push day`: the button opens no dialog, deletes nothing, and shows
     `This exercise is used by these workouts: Push day. Remove it from them first.` and then
     `It shows there as "Missing exercise".`;
   - used by the workout in progress only: it shows the existing `This exercise is part of the
     workout in progress. Finish or discard that workout first.`, without the extra line;
   - if `Push day` starts using it while the dialog is open, `Delete` deletes nothing, closes the
     dialog and shows the first two lines. If the record became readable meanwhile, it is kept and
     the dialog closes;
   - if the delete fails, the record stays and `Couldn't delete the exercise. Try again.` shows.
5. **Workouts that use it. This widens `workout-management`'s `Missing exercise` label to
   exercises that can't be read.** `Push day` holds null-measurement `Bench press`, then `Squat`:
   - `/workouts` shows `2 exercises` and the badges `Missing exercise`, `Squat`;
   - its edit screen opens with `1. Missing exercise`. `Save` shows
     `Remove the missing exercises before saving.` and focuses `Remove Missing exercise`;
   - the picker offers `Squat` but not `Bench press`;
   - after `Remove Missing exercise` and `Save`, the unreadable `Bench press` can be deleted;
   - Home still shows `2 exercises` for the unedited `Push day`. `Start` creates no session and
     shows `Couldn't start the workout. Try again.`, as today.
6. **Log, existing tests and quality.**
   - Reading the list twice with null-measurement `Bench press` logs one `warn`,
     `Exercise can't be read`, with `issuePaths` `["measurement"]` and no stored value. A finish
     that then skips the same exercise in that app run logs nothing more.
   - Only the test changes under "Authorised test changes" are made. A record with
     `muscleGroupIds: "Peito"` keeps its normal row and is still repaired by saving the edit form,
     as existing tests assert.
   - The new states pass the existing `vitest-axe` check, buttons are at least
     `sizing.touchTarget` tall, and styles come from `styles/`.

### Authorised test changes
- **By subject:** tests whose subject is `logUnreadableSession` are retargeted to
  `logUnreadableRecord`. That covers the test file's name, its import and its `describe` titles.
  Every assertion stays.
- **By line:** `components/ExerciseList.test.tsx` 312 and 317 use an 80-character name, which
  `exerciseSchema` refuses, so it would now be unreadable. Both become 60 characters; what they
  assert stays.

No other existing assertion changes. If another fixture turns out to be unreadable under the rule,
Artificer reports it instead of loosening the test.

## Edge cases
- **Workout with only the damaged exercise.** After `Remove`, `Save` shows
  `Add at least one exercise.` The user adds another exercise or deletes the workout. Either one
  unblocks the delete.
- **Archived workouts block too**, as today. Their edit screen opens from the `Archived` section.
- **Blocked by a damaged workout.** If that workout can't be opened, the exercise stays blocked
  until `unreadable-workout-records` ships.
- **Saving a workout damaged under it.** The write only checks that the exercise exists. If the
  damage happens after the form's last read, the save still passes, as today.
- **Starting such a workout.** Start reads the exercise itself, so it never says
  `missing exercise` here. A bad `measurement`, name or rest shows the message in criterion 5. If
  only the timestamps are bad, the workout starts, and its finish reports the exercise as
  `unreadable-exercise-at-finish` defines.
- **Same name as an unreadable exercise.** The form no longer compares it, but the write still
  does, so `An exercise with this name already exists.` still shows.
- **Unreadable exercise whose `name` is not text.** Adding or editing any exercise shows
  `Couldn't save the exercise. Try again.` until it is deleted or
  `unreadable-exercise-editing` ships.
- **Edit URL typed or bookmarked** for an unreadable exercise. Nothing links to it, and it behaves
  as today until `unreadable-exercise-editing`. It may still open and save.
- **Workout form with only unreadable exercises.** The picker says `No exercises yet.` Accepted
  until `unreadable-exercise-in-workouts`.
- **Non-string keys.** A readable workout or session can't use one, because both need UUIDs, so
  normally nothing blocks that delete.
- **Another window** deletes, repairs or damages a record: the section and the list follow live.
- **Double tap on `Delete`.** One delete only (existing guard).
- **Name with markup** (`<b>Squat</b>`) shows as plain text. A long one wraps.
- **Muscle groups fail to load.** The section and Delete still work.

## Open questions / assumptions
Confirmed by the developer on 2026-12-23 ("Aprovado"):
1. **Split** into `unreadable-exercise-list` (this one), `unreadable-exercise-editing` and
   `unreadable-exercise-in-workouts`, in that order.
2. **An exercise whose only damage is `muscleGroupIds` stays usable**: normal row,
   `No muscle groups`, repaired when the edit form is saved.
3. **Any other damage: delete only**, even where the edit form could fix it today (an empty name,
   a load of 600 kg, a rest of -5).
4. **`Missing exercise` in workouts is acceptable** until `unreadable-exercise-in-workouts`.

New, for this Checkpoint:

5. **Where do unreadable exercises go?** *Chosen:* their own section above the filter, so they are
   noticed. *Alternatives:* below the list, like archived workouts, or mixed in by name.
6. **Show the stored name when it is valid?** *Chosen: yes*, as history does with a workout's
   name, so you know what you are deleting. *Alternative:* never show it.
7. **Explain the `Missing exercise` label when a workout blocks the delete?** *Chosen: yes*, with
   `It shows there as "Missing exercise".`, or the user can't tell which row to remove.
   `unreadable-exercise-in-workouts` changes it. *Alternative:* only the existing message.
8. **What shows when every exercise is unreadable?** *Chosen:* `No other exercises.` below the
   section. *Alternative:* `No exercises yet.`, which would be wrong.
9. **Where does focus go after a delete?** *Chosen:* the section heading, then the filter field,
   which may open the phone's keyboard, as deleting a muscle group does with its field.
   *Alternative:* the page title, which needs a change to the page.
10. **Size check: one Artificer pass.** Six criteria, one new `/lib` module, one new component, no
    new screen.
