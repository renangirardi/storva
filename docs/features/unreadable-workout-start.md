# Feature Brief: unreadable-workout-start

> Status: approved at the Herald Checkpoint on 2026-12-23, with the three recommended answers.

Written by Herald (Feature Brief Mode). Backlog entry: `docs/feature-backlog.md`,
**unreadable-workout-start**, the second of three slices of `unreadable-workout-records`.

## Title
Unreadable workouts on Home: they are listed with a Delete, the empty states are correct, and
`Start` refuses a workout that can't be read.

## Context
The Quest Brief's "Train" capability starts from Home. `unreadable-workout-list` (done) took damaged
workouts out of Home's Start list, but Home doesn't say so and `Start` doesn't check the record.

**What exists today** (read in the code on 2026-12-23 at 2fd5c31; nothing was run or reproduced):
- `HomeSessionSection.tsx` shows the unreadable sessions, then `Workout in progress` or
  `StartWorkoutSection`. After a discard it focuses the first `h2` of that area.
- `StartWorkoutSection.tsx` reads `useWorkoutList`, which holds readable workouts only. With only
  damaged ones stored, `NoStartableWorkouts.tsx` says `No workouts yet.`; with archived ones too, it
  says `All your workouts are archived.` Both are wrong.
- `startWorkoutSession.ts` checks the exercises, not the workout. By reading: damage only to
  `createdAt`, `updatedAt` or an item `id` starts normally; missing `items` or 0 planned sets throws
  and shows `Couldn't start the workout. Try again.`
- `useWorkoutLibrary`, `UnreadableWorkoutsSection`, `noActiveWorkoutsText` and `checkStoredWorkout`
  already exist and are reused. The first two serve only `/workouts` today.

Modules it likely touches (`docs/codemap.md`, `workout-management`, `workout-archive` and
`workout-session` rows): `lib/db/startWorkoutSession.ts`, `lib/domain/workoutSession.ts` (one text),
`components/{HomeSessionSection,StartWorkoutSection,NoStartableWorkouts}.tsx`, the unreadable
workout components and hook, and one small new component that places the section on Home.

**Size limits:**
- `HomeSessionSection.tsx` and `StartWorkoutSection.tsx` are in `eslint-suppressions.json` for
  function length. Those functions may not grow, and no file is added to that list. If one drops
  under the limit, its entry is reduced in the same change.
- `startWorkoutSession` is about one line under the 50-line function limit, so the new check needs
  a helper.
- `styles/controls.ts`, `docs/codemap.md` and `docs/architecture.md` are nearly full. No new shared
  style is needed; edit the documents in place.

No schema, store, Dexie version or route changes.

## Scope
1. **Section on Home.** When at least one workout is unreadable, Home shows the
   `Unreadable workouts` section of `/workouts`: same heading, items, order, texts, button names and
   dialog. The order on Home is:
   1. unreadable sessions, as today;
   2. `Workout in progress`, when a readable session is in progress;
   3. `Unreadable workouts`;
   4. `Start a workout`, when no readable session is in progress.

   The section stays, with an open dialog, when a session starts or ends. It needs only the
   workouts: if they fail to load there is no section, and the rest of Home behaves as today.
2. **Empty states of `Start a workout`.** They depend on the workouts stored:

   | Active | Archived | Unreadable | Text | Link |
   | --- | --- | --- | --- | --- |
   | None | None | None | `No workouts yet.` (as today) | `New workout` |
   | None | None | Some | `No other workouts.` | `New workout` |
   | None | Some | None | `All your workouts are archived.` (as today) | `Workouts` |
   | None | Some | Some | `All your other workouts are archived.` | `Workouts` |
   | Some | Any | Any | None: the list of active workouts, as today | None |

   The texts are those of `/workouts`. An unreadable workout never counts as archived, whatever its
   `archivedAt`. One whose only damage is `archivedAt` is readable and counts as archived.
3. **Delete on Home** is the delete of `unreadable-workout-list` (scope item 6), unchanged: the
   in-progress block, dialog, transaction, failure text and log. One addition, on Home only: when no
   session in progress is left, the item's `This workout is in progress. Finish or discard it
   first.` goes away. While another one is left, it stays until the next tap, like the refusal of
   `Start`.
4. **Focus on Home.**
   - Cancel, Escape, and a blocked or failed delete return focus to the item's button.
   - After `Delete`, once the item is gone, focus goes to the `Unreadable workouts` heading if any
     item is left. Otherwise it goes to the `Start a workout` heading or, if a readable session is
     in progress, to the heading of its `Workout in progress`. The same applies when the record
     turned out to be gone or readable, or another window removed or repaired it with the dialog
     open.
   - After a session is discarded on Home, focus goes where it goes today: the first session section
     left, or `Start a workout`. It never goes to `Unreadable workouts`, which now comes between.
5. **`Start` checks the workout** inside its transaction, with the rule of `unreadable-workout-list`
   (scope item 1). The checks run in this order, and the first that applies decides:

   | Stored when `Start` is tapped | Result |
   | --- | --- |
   | A readable session in progress | Opens it (as today), even if the workout is unreadable |
   | Only unreadable sessions in progress | The existing refusal (as today) |
   | The workout is gone | `This workout no longer exists.` (as today) |
   | **The workout is unreadable** | The new refusal below |
   | An exercise is missing or unreadable | The existing refusals (as today) |
   | The workout changed but is readable, or was archived | Starts with what is stored (as today) |

   The new refusal shows in the workout's row, as `role="alert"`: `This workout can't be read, so it
   can't be started. Delete it in Workouts instead.` Home stays open.
6. **A refused start writes nothing**: no session, and no change to any workout or exercise.
7. **Log.** Refusing an unreadable workout logs the existing `warn`, `Workout can't be read`, with
   `{ issuePaths }` only. It shares the "once per key per app run" of the lists. Its exercises are
   not read or logged. No refusal logs `Starting a workout session failed`; a database error still
   does, with `Couldn't start the workout. Try again.`

**Shared data.** `workout-management` owns the `workouts` record and its deletion policy, and
`workout-session` owns `workout_sessions`. This feature changes neither.

## Out of scope
- **`unreadable-workout-editing`** owns the edit route of an unreadable workout; checking the stored
  record again when creating, saving or archiving; and not reserving damaged names.
- **`unreadable-session-records`** owns `workout_sessions` records with an unknown `status`.
- **`unreadable-muscle-group-records`** owns damaged `muscle_groups` records.
- **`data-export-import`** owns refusing damaged records on import.
- **`focus-on-unavailable-controls`** owns focus on a button that becomes `disabled`.
- `/workouts`: nothing changes there.
- Refusing to start an archived workout that Home still shows. It starts, as `workout-archive` says.
- Repairing a damaged workout, viewing its raw data, bulk delete, or undo.

## Acceptance criteria
Fixture, as in `unreadable-workout-list`: `Bench press` and `Squat` are valid load exercises. `Legs`
is a valid workout with `Squat`. "`Push day` without `items`" is a valid `Push day` with that field
removed. Damaged records are written straight to IndexedDB, past the schemas.

1. **The section on Home. This changes `unreadable-workout-list`, where Home didn't show them.**
   With `Legs`, `Push day` without `items` and a workout whose `name` is `{}`:
   - Home shows `Unreadable workouts` before `Start a workout`, with two items, `Push day` first,
     and buttons `Delete workout that can't be read, 1 of 2` and `…, 2 of 2`. `Start a workout`
     lists only `Legs`, which starts;
   - with a readable session of `Legs` in progress, the headings are `Workout in progress`, then
     `Unreadable workouts`, with no `Start a workout`;
   - with one unreadable session instead, they are `Workout in progress`, `Unreadable workouts`,
     `Start a workout`;
   - with only `Legs` stored, there is no `Unreadable workouts` heading;
   - if a session of `Legs` starts in another window while the dialog for `Push day` is open, the
     dialog stays open and `Delete` deletes `Push day`.
2. **Empty states. This changes `workout-archive` scope item 4, only when a workout is unreadable.**
   Each row of the table in scope item 2 is tested on Home, with its exact text and the link's
   `href`: `/workouts/new` for `New workout`, `/workouts` for `Workouts`. Also:
   - `Push day` without `items` and with a valid `archivedAt`, alone: `No other workouts.`;
   - `Push day` with `archivedAt: "garbage"` as only damage, alone: `All your workouts are
     archived.` and no `Unreadable workouts` section.
3. **Delete and focus.** With the first state of criterion 1:
   - deleting `Push day` removes that record only, and focus goes to the `Unreadable workouts`
     heading. Deleting the other removes the section, and focus goes to the `Start a workout`
     heading, also when no active workout is left;
   - with a readable session of `Legs` in progress, focus after the last delete goes to the
     `Workout in progress` heading;
   - `Cancel` deletes nothing and returns focus to the button.

   With `Push day` without `items` and its session in progress, readable or not:
   - its button opens no dialog, deletes nothing and shows `This workout is in progress. Finish or
     discard it first.`;
   - after that session is discarded on Home, the message is gone, focus is on the `Start a workout`
     heading, and the workout can be deleted.
4. **Start refuses an unreadable workout. This changes what `Start` did with damage that didn't stop
   it.** Starting from a valid `Push day` of `Bench press`, `Squat`, `startWorkoutSession` creates
   no session, leaves every store unchanged and reports the workout as unreadable for each of:

   | Damage | `issuePaths` |
   | --- | --- |
   | `items` missing, or both items use `Squat` | `items` |
   | The first item's `plannedSets` is `0` | `items.0.plannedSets` |
   | The first item's `id` is `"x"` (starts today) | `items.0.id` |
   | `createdAt` or `updatedAt` is `"yesterday"` (starts today) | that field |
   | `name` is 61 characters | `name` |

   With `archivedAt: "garbage"` as only damage, or two items with the same item `id`, it starts.
   - On Home, if `Push day` is damaged after it was listed and its row is still shown, `Start` shows
     the exact text of scope item 5 in that row, and `/session` doesn't open.
   - Order: with that damage and a readable session in progress, `/session` opens. With only an
     unreadable session in progress, the existing refusal shows. If `Bench press` is also
     unreadable, the new text shows and no exercise is logged.
   - A `Push day` whose name and planned sets were changed after it was listed starts with the
     stored ones. One deleted after it was listed shows `This workout no longer exists.` and
     logs nothing.
5. **Log.** Two refused starts of the same workout log one `warn`, `Workout can't be read`, with the
   `issuePaths` above and no name, id or other stored value. If Home had already logged that record,
   they log nothing more. No `error` line is logged. If reading the workout fails, the row shows
   `Couldn't start the workout. Try again.`, one `Starting a workout session failed` is logged, and
   no session exists.
6. **Existing tests and quality.** No existing assertion changes (see below). Home passes the
   existing `vitest-axe` check with the section, with its dialog open and with the new refusal.
   Styles come from `styles/`, buttons are at least `sizing.touchTarget` tall, and the size limits
   under "Context" hold.

### Changes to existing tests
**None is needed**, so there is nothing to authorise. This was checked by reading the tests that
render Home or call `startWorkoutSession`. It holds because:
- `components/StartWorkoutSection.unreadableWorkout.test.tsx` 30-32 renders `StartWorkoutSection`
  alone and expects one list item, one button and no `Push day`. The section therefore goes
  **beside** `StartWorkoutSection`, not inside it, and that component still works with only `db`.
- `components/StartWorkoutSection.archive.test.tsx` 112-127 and 154-164, and
  `lib/db/workoutArchive.integration.test.ts` 63-70, assert archived behavior that stays.
- `components/HomeSessionSection.test.tsx` 236-299 (focus after a discard) and
  `components/UnreadableSessionSections.test.tsx` 114-116 (headings) have no unreadable workout.
- `lib/domain/classifyWorkoutRecord.test.ts` 95-102 already asserts the four texts.

If Artificer finds an assertion that must change, it stops and reports it for authorisation.

## Edge cases
- **The list catches up after a refusal.** The row leaves the Start list with its message, and the
  workout is then in `Unreadable workouts`. If the row's button had focus, focus is lost, as today
  when a row leaves live. Accepted.
- **The workout is repaired while the refusal shows.** The message stays until the next `Start` tap,
  as the existing exercise refusals do. That tap starts it.
- **Damaged while its session is in progress.** The session goes on: it never reads the workout.
- **An unreadable session and an unreadable workout** both show, each with its own button.
  Discarding or deleting one leaves the other.
- **`New workout` while a stored `name` isn't text.** Saving still shows `Couldn't save the workout.
  Try again.` until that workout is deleted or `unreadable-workout-editing` ships.
- **Another window** deletes, repairs or damages a workout: the section, list and empty state follow
  live. With no dialog open, focus doesn't move.
- **Exercises fail to load.** `Start a workout` shows its existing failure message. The section
  still shows, because it doesn't need them.
- **Double tap** on `Start` or `Delete`: one attempt (existing guards).
- **Keys that aren't text, markup in names, long names:** as in `unreadable-workout-list`.

## Open questions / assumptions
Answered at the Herald Checkpoint on 2026-12-23: the recommended answer to all three.

1. **Where does the section go relative to the Start list?** *Recommended:* above it, as on
   `/workouts`, so it is noticed and `No other workouts.` reads correctly. *Alternative:* below it,
   so `Start` stays at the top until the damaged workout is deleted.
2. **Does it show during a workout in progress?** *Recommended:* yes, below `Workout in progress`.
   Home then has one rule, and an open dialog never disappears because a session started.
   *Alternative:* hide it until the session ends, which keeps Home to `Resume` and `Discard
   workout`.
3. **What does the refusal say?** *Recommended:* `This workout can't be read, so it can't be
   started. Delete it in Workouts instead.` The row shows it only while Home's list is out of date,
   and opening Workouts reads the list again. *Alternative:* end at `started.`, with no next step.

Confirmed on 2026-12-23 in `unreadable-workout-list`, not reopened: `Start` refuses any unreadable
workout; damage only to `archivedAt` stays usable; a workout in progress blocks the delete;
duplicate item ids aren't damage.

Assumptions:
- After the last delete, focus goes to a heading and not to a `Start` button, because pressing
  Enter again there would start a workout. Home's discard already does this.
- The in-progress message goes away with the session because, on Home, the session is discarded on
  the same screen. `/workouts` keeps its behavior.
- **Size check: one Artificer pass.** Six criteria, no new `/lib` module, no new screen. The Home
  and Start parts could ship apart, but the developer approved them as one slice.
