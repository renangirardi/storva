# Feature Brief: unreadable-workout-list

> Status: draft, awaiting the Herald Checkpoint. The split was approved on 2026-12-23.

Written by Herald (Feature Brief Mode). Backlog entry: `docs/feature-backlog.md`,
**unreadable-workout-list**, the first of three slices of `unreadable-workout-records`.

## Title
Unreadable workouts on `/workouts`: a damaged workout record is listed as `Unreadable workout`
with a Delete, and no longer breaks the screens that list workouts.

## Context
The Quest Brief's "Plan" capability covers a library of workouts, and "Train" starts from it. Today
one damaged workout (from an import, old data or DevTools) can break `/workouts` and Home.

**What exists today** (read in the code on 2026-12-23; nothing was run or reproduced):
- `lib/db/listWorkouts.ts` returns every record unchecked, A-Z. `hooks/useWorkoutList.ts` gives it
  to `/workouts`, Home's Start list and, through `useWorkoutFormData`, both workout forms.
- A missing `items` throws in `WorkoutList.tsx` (51) and `StartWorkoutSection.tsx` (163). `app/` has
  no `error.tsx`, so the whole screen breaks.
- A name that isn't text throws in the form's name check, before its `try` (`WorkoutForm.tsx`, 198).
  `Save` then does nothing visible.
- When a damaged workout blocks an exercise delete, a name that isn't text shows as blank.
- `Delete workout` is only on the edit screen. `deleteWorkout` works by key and never reads the
  workout's fields.
- A finish, history and `/progress` don't read `workouts`.

The direct model is `unreadable-exercise-list`. Modules it likely touches (`docs/codemap.md`,
`workout-management` row):
- one new pure module in `lib/domain/` (the check);
- `lib/db/`: `listWorkouts.ts`, `deleteWorkout.ts`, `findExerciseDeleteBlockers.ts` and
  `logUnreadableRecord.ts`, extended in place;
- `lib/domain/`: `exerciseDeleteBlockers.ts`, `workoutDeleteBlockers.ts`, and the comment of
  `isWorkoutArchived` in `workout.ts`, which names the old backlog entry;
- `components/WorkoutList.tsx`, new components for the section and a hook for its delete. Sharing
  code with the exercise ones is Artificer's choice, if their tests pass unchanged.

**Size limits.** `WorkoutForm.tsx` and `StartWorkoutSection.tsx` are in `eslint-suppressions.json`
and may not grow; neither needs new logic. `styles/controls.ts` is near 300 lines and no new style
is needed. `docs/codemap.md` and `docs/architecture.md` are nearly full: edit them in place.

No schema, store, Dexie version or route changes.

## Scope
1. **Readability rule.** A workout is readable when it passes `workoutSchema` with `archivedAt` left
   out of the check. Any other failure makes it unreadable, including a bad `id`, `createdAt` or
   `updatedAt`, no exercises, or the same exercise twice. The check is pure, takes one record and
   never throws.
   - **Only `archivedAt` damaged:** readable. `isWorkoutArchived` is unchanged, so any stored value,
     `null` included, lists it under `Archived` as a normal row. `Unarchive workout` repairs it.
   - **Two items with the same item `id`:** readable, because `workoutSchema` accepts them.
   - **An exercise that is missing or unreadable** doesn't make the workout unreadable.
     `unreadable-exercise-in-workouts` still covers it.
2. **What readers of the list receive.** `listWorkouts` and `useWorkoutList` keep their return type
   and order, but hold readable workouts only, each exactly as stored. `/workouts` also gets the
   unreadable ones, from the same live read. A database error still fails the whole read; it is
   never shown as an unreadable workout. Effects per screen:

   | Screen | With an unreadable workout |
   | --- | --- |
   | `/workouts` | In its own section (item 3), never in a normal list |
   | Home's Start list | Not listed; the other workouts can be started |
   | Workout form, name check on `Save` | Its name is not compared (see Edge cases) |

3. **Section on `/workouts`.** When at least one workout is unreadable, a section with the `h2`
   `Unreadable workouts` comes first, below `New workout` and above the active workouts. Each item
   shows:
   - `Unreadable workout`;
   - the stored name as plain text, only if it passes `workoutNameSchema`. No other stored value is
     shown;
   - `storva can't read this workout, so it can't be edited or started. Nothing has been deleted.`
   - a `Delete workout` button with the existing delete icon. There is no link and no row icon.

   Items with a usable name come first, A-Z; the others follow. Ties and unnamed items are in
   primary-key order. An unreadable workout is never under `Archived`, whatever its `archivedAt`.
4. **Telling several apart.** The button's accessible name is `Delete workout that can't be read`,
   plus `, <i> of <n>` when there is more than one.
5. **Rest of the screen.** Below the section, in place of the active list when it is empty:

   | Readable workouts | With the section | Without it (as today) |
   | --- | --- | --- |
   | None | `No other workouts.` | `No workouts yet.` |
   | Archived only | `All your other workouts are archived.` | `All your workouts are archived.` |

   The `Archived` section stays last.
6. **Delete** follows `Delete workout` on the edit screen, inside the item:
   - A workout in progress blocks it: a session record with status `in-progress` whose `workoutId`
     equals the stored key, even if that session can't be read. No dialog opens, and the item shows
     the existing `This workout is in progress. Finish or discard it first.` as `role="alert"`.
   - Otherwise `ConfirmDialog` opens, focus on `Cancel`, with `Delete` / `Cancel`. The text is the
     existing `Delete "<name>"? This can't be undone. Past sessions of this workout stay in your
     history.` Without a usable name it starts with `Delete the workout that can't be read?`
   - `Delete` uses the stored key, never converted to text, so any key type works. One transaction
     checks again that the record exists, is still unreadable and is not in progress. If it is gone
     or now readable, nothing is deleted, the dialog closes and the list follows the database.
   - A failure keeps the record, closes the dialog and shows `Couldn't delete the workout. Try
     again.` It logs the existing `Deleting a workout failed`, with the error name only.
   - Exercises and sessions are never written.
7. **Focus.** Cancel and Escape return focus to that item's button. After `Delete`, once the item is
   gone, focus goes to the first of these on screen: the `Unreadable workouts` heading, the first
   active workout's link, the text that replaces the active list. The same applies when the record
   turned out to be gone or readable.
8. **Deleting an exercise that an unreadable workout uses** is still blocked, on `/exercises` and on
   the exercise's edit screen. A workout uses an exercise as today: `items` is a list and one entry
   has that `exerciseId`. The existing sentence `This exercise is used by these workouts: <names>.
   Remove it from them first.` then says, per workout:
   - readable: its name, as today;
   - unreadable with a usable name: `<name> (unreadable)`;
   - unreadable without one (not text, blank, or over 60 characters): `Unreadable workout`.

   Entries are sorted A-Z as shown, one per workout, so two unnamed ones give the text twice. If at
   least one is unreadable, one more line says `Unreadable workouts can't be edited. Delete them in
   Workouts instead.` It comes after the workouts sentence and, for an unreadable exercise, after
   `It shows there as "Unreadable exercise".`, but before the line about the workout in progress.
   That "It shows there" line needs at least one readable workout among them, because an unreadable
   one shows no exercises.
9. **Log.** The list and the exercise delete check log one `warn`, `Workout can't be read`, per
   unreadable workout, with `{ issuePaths }`: schema paths from item 1, never stored values, names
   or keys. It is at most once per key per app run, shared by all readers of `workouts`. A workout
   whose only damage is `archivedAt` is not logged.

**Shared data.** `workout-management` owns the `workouts` record, its ranges and its deletion
policy: blocked while its session is in progress, otherwise a permanent delete. All of that applies
here. `unreadable-workout-start` and `unreadable-workout-editing` reuse the rule in item 1.

## Out of scope
- **`unreadable-workout-start`** owns Home and Start:
  - showing unreadable workouts on Home with Delete, and Home's empty states when some exist;
  - Start checking the workout again in its transaction, and refusing an unreadable one.
- **`unreadable-workout-editing`** owns the edit route and the writes:
  - `/workouts/edit?id=` of an unreadable workout;
  - the name checks inside `createWorkout` and `updateWorkout`, so damaged names aren't reserved;
  - saving and archiving checking the stored record again.
- **`unreadable-session-records`** and **`unreadable-muscle-group-records`** own damaged records of
  those stores.
- **`data-export-import`** owns refusing damaged records on import.
- **`focus-on-unavailable-controls`** owns focus on a button that becomes `disabled`.
- Repairing a damaged workout, viewing its raw data, bulk delete, or undo.

## Acceptance criteria
Fixture: `Bench press` and `Squat` are valid load exercises. `Legs` is a valid workout with `Squat`.
Damaged records are written straight to IndexedDB, past the schemas. "`Push day` without `items`" is
a valid `Push day` with that field removed. "`Push day` with 0 sets" has `Bench press` with
`plannedSets: 0`, then `Squat`.

1. **Readability rule. This changes `workout-management`'s "one row per workout".** Unit tests of
   the pure check cover each row, starting from a valid `Push day` of `Bench press`, `Squat`. None
   throws.

   | Damage | Result | `issuePaths` |
   | --- | --- | --- |
   | None, an extra unknown field, or an `exerciseId` with no record | Readable | none |
   | `archivedAt` is `"garbage"` or `null` | Readable | none |
   | Both items have the same item `id` | Readable | none |
   | `items` missing, `"x"` or `[]`, or both items use `Squat` | Unreadable | `items` |
   | The first item is `null` | Unreadable | `items.0` |
   | The first item's `plannedSets` is `0`, `21` or `"3"` | Unreadable | `items.0.plannedSets` |
   | `name` missing, `{}`, `"   "`, or 61 characters | Unreadable | `name` |
   | `createdAt: "yesterday"` | Unreadable | `createdAt` |
   | `id: 5` | Unreadable | `id` |
   | `name: ""` and `archivedAt: "garbage"` | Unreadable | `name` only |

2. **The list. This changes the 0-items and same-exercise-twice Edge cases of
   `workouts-exercise-badges`, which showed such workouts as rows.** With `Legs`, `Push day` without
   `items` and a workout whose `name` is `{}`, `/workouts`:
   - shows the `Unreadable workouts` section before the active list, with two items and no link. The
     first shows `Push day`; the second shows no name;
   - names the buttons `Delete workout that can't be read, 1 of 2` and `…, 2 of 2`;
   - lists only `Legs` as a normal row. If `Push day` also has a valid `archivedAt`, there is still
     no `Archived` heading.

   With only `Push day` without `items` stored, it shows the section and `No other workouts.`, not
   `No workouts yet.`, and the button is `Delete workout that can't be read`. With `Legs` archived
   as well, it shows the section, `All your other workouts are archived.` and `Legs` under
   `Archived`.
3. **Delete.** From the first state of criterion 2:
   - the first button opens `Delete "Push day"? This can't be undone. Past sessions of this workout
     stay in your history.` with focus on `Cancel`. `Cancel` and Escape delete nothing and return
     focus to the button;
   - `Delete` removes that record only, and focus goes to the `Unreadable workouts` heading;
   - the item left asks `Delete the workout that can't be read? This can't be undone. Past sessions
     of this workout stay in your history.` Deleting it removes the section, and focus goes to the
     link of `Legs`;
   - with no active workout left, focus goes to `No workouts yet.` or, if `Legs` is archived, to
     `All your workouts are archived.`;
   - with otherwise valid records under the keys `5` and `"5"`, deleting the item for `5` leaves the
     record under `"5"`. A date and an array as key work too.
4. **Blocked, changed or failed delete.** For `Push day` without `items`:
   - with its session in progress, the button opens no dialog, deletes nothing and shows `This
     workout is in progress. Finish or discard it first.` The same happens when that session can't
     be read. After the session is discarded, the workout can be deleted;
   - if the session starts while the dialog is open, `Delete` deletes nothing, closes the dialog and
     shows that message;
   - if the record became readable while the dialog was open, it is kept, the dialog closes and it
     becomes a normal row. If it was already deleted, the dialog closes and no error shows;
   - if the delete fails, the record stays and `Couldn't delete the workout. Try again.` shows.
5. **Deleting an exercise. This changes the text `exercise-management` criterion 16 shows for a
   damaged workout.** `Bench press` is used by a valid `Arms`, by `Push day` with 0 sets, and by the
   same damage with `name: {}`:
   - its edit screen shows, in one alert and in this order, `This exercise is used by these
     workouts: Arms, Push day (unreadable), Unreadable workout. Remove it from them first.` and
     `Unreadable workouts can't be edited. Delete them in Workouts instead.` Nothing is deleted;
   - a name of `"   "` or of 61 characters gives `Unreadable workout`;
   - if `Bench press` itself is unreadable, `It shows there as "Unreadable exercise".` comes between
     the two lines. Without `Arms`, that line is absent;
   - with only readable workouts, every message is exactly as today;
   - once the damaged workouts are deleted on `/workouts` and `Arms` no longer uses it,
     `Bench press` can be deleted.
6. **Other screens, log, existing tests and quality.**
   - With `Legs` and `Push day` without `items`, Home lists only `Legs`, and it starts. This changes
     `home-workout-exercise-count`'s Edge cases: a workout with 0 items, or with the same exercise
     twice, has no row on Home.
   - With a workout whose `name` is `{}`, `Save` of a new workout shows `Couldn't save the workout.
     Try again.` instead of nothing. Saving `Legs` with its name unchanged works.
   - Reading the list twice with `Push day` with 0 sets logs one `warn`, `Workout can't be read`,
     with `issuePaths` `["items.0.plannedSets"]`, and no name or id. Trying to delete `Bench press`
     in the same app run logs nothing more.
   - `archivedAt: "garbage"` as only damage: `Push day` is under `Archived`, links to its edit
     screen and logs nothing. The four existing tests of that value pass unchanged.
   - Only the test changes under "Changes to existing tests" are made.
   - The new states pass the existing `vitest-axe` check, buttons are at least `sizing.touchTarget`
     tall, styles come from `styles/`, and no file in `eslint-suppressions.json` grows.

### Changes to existing tests
Line numbers as of d39dd18. **Authorised by the developer with the split (2026-12-23):**
- **`components/StartWorkoutSection.exerciseCount.test.tsx` 110-126**: the empty workout and the one
  with an exercise twice are now unreadable. Both tests assert instead that Home has no
  `Start, Empty` or `Start, Twice` button. They don't assert the empty state, which
  `unreadable-workout-start` changes.
- **`components/WorkoutList.test.tsx` 284**: the name is over 60 characters. It becomes exactly 60;
  what the test asserts stays.
- **`workoutRecord` in `testing/exerciseFixtures.ts` 148**: its records fail the schema. It, or its
  callers, must give valid workouts, with UUIDs in place of ids such as `w1`, `bench` and `squat`,
  also where a test uses the id again (`DeleteExerciseSection.test.tsx` 262). Names, messages and
  results asserted stay. The files are `components/DeleteExerciseSection.test.tsx`,
  `components/EditExerciseScreen.unreadable.test.tsx`,
  `components/UnreadableExerciseItem.test.tsx`, `lib/db/deleteExercise.test.ts` and
  `lib/db/findExerciseDeleteBlockers.test.ts`.

**Not in the approved proposal; needs approval at this Checkpoint (Open question 1):**
- **`components/WorkoutList.badges.test.tsx` 140-153**: the same two kinds of workout, on
  `/workouts`. Both tests assert instead that the workout is in `Unreadable workouts`, with its name
  and no link.
- **`lib/domain/exerciseDeleteBlockers.test.ts` 63-74** (`workoutNameOf`): it asserts a blank for a
  name that isn't text, which scope item 8 replaces. If the function goes, these tests are replaced
  by tests of the three texts in that item.

No other existing assertion changes. In particular, the result of `findExerciseDeleteBlockers` keeps
its exact shape when no unreadable workout blocks. If another fixture turns out to be unreadable
under the rule, Artificer reports it instead of loosening the test.

## Edge cases
- **Home with no readable active workout.** Until `unreadable-workout-start`, Home may wrongly say
  `No workouts yet.` or `All your workouts are archived.` Accepted (developer, 2026-12-23). No new
  test asserts either text for that case.
- **Damaged after Home listed it.** `Start` behaves as today until `unreadable-workout-start`.
- **Same name as an unreadable workout.** The form no longer compares it, but the write still does,
  so `A workout with this name already exists.` still shows.
- **Unreadable workout whose `name` is not text.** Adding or renaming any workout shows
  `Couldn't save the workout. Try again.` until it is deleted or `unreadable-workout-editing` ships.
- **Edit URL typed or bookmarked** for an unreadable workout. Nothing links to it. It behaves as
  today until `unreadable-workout-editing`: it may open and save, or break.
- **`items` is not a list.** The app can't tell which exercises it used, so it blocks no exercise
  delete, as today.
- **Keys that aren't text.** A readable session needs a UUID as `workoutId`, so normally nothing
  blocks that delete.
- **Damaged workout and unreadable session in progress.** The user discards the session on Home, as
  today, then deletes the workout.
- **Another window** deletes, repairs or damages a record: the section and the lists follow live.
- **Double tap on `Delete`.** One delete only (existing guard).
- **Name with markup** (`<b>Legs</b>`) shows as plain text. A long one wraps.
- **A valid workout really named `Unreadable workout`** is an ordinary row. No rule compares labels.
- **Workouts or exercises fail to load.** `/workouts` shows its existing failure message and no
  section.

## Open questions / assumptions
Confirmed by the developer on 2026-12-23 ("Aprovado"), not reopened:
- **Split** into `unreadable-workout-list` (this one), `unreadable-workout-start` and
  `unreadable-workout-editing`, in that order, before `data-export-import`.
- **A workout whose only damage is `archivedAt` stays usable**, listed under `Archived`.
- **A workout in progress still blocks** deleting its damaged record.
- **A blocked exercise delete names the damaged workouts**, `Push day (unreadable)` or `Unreadable
  workout`, and says to delete them in Workouts.
- **Start will refuse any unreadable workout**, even one with only bad timestamps or a bad item
  `id`, which starts today (`unreadable-workout-start`).
- **Two items with the same item `id` are not damage.**

For the developer at this Checkpoint, recommended answer first:

1. **Approve the two test changes the proposal missed?** *Recommended: yes.* They follow from the
   approved rule and message. *Alternative:* keep workouts with no exercises, or with one twice, as
   normal rows, which needs an exception to the rule.
2. **Text when all readable workouts are archived and some are unreadable?** *Recommended:*
   `All your other workouts are archived.` *Alternative:* keep `All your workouts are archived.`,
   which would be wrong next to the section.

Assumptions, following `unreadable-exercise-list`:
- The section comes first so that it is noticed, a valid stored name is shown, and `No other
  workouts.` replaces the empty text.
- After the last delete, focus goes to the first workout's link, because `/workouts` has no filter.
- **Size check: one Artificer pass.** Six criteria, one new `/lib` module, no new screen.
