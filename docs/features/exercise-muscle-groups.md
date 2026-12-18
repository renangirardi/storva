# Feature Brief: exercise-muscle-groups

> Status: approved (Herald Checkpoint, 2026-12-18: Q1 and Q2 defaults, all other defaults).

Written by Herald (Feature Brief Mode) during `/quest-forge exercise-muscle-groups`. Backlog
entry: `docs/feature-backlog.md`, **exercise-muscle-groups**, one of the six experience features
requested on 2026-12-14: "Each exercise is linked to one or more muscle groups chosen from that
list." It builds on `muscle-group-management` (done) and implements the deletion policy that
Brief decided (its Scope item 7). `progress-dashboard` builds on both.

## Title
Exercise muscle groups: choose one or more muscle groups for each exercise on its create and edit
form, show them on `/exercises`, and block deleting a muscle group while an exercise uses it.

## Context
The Quest Brief's "Plan" goal is a personal exercise library. The developer wants progress per
muscle group (`progress-dashboard`), which needs every exercise to say which groups it trains.
`muscle-group-management` built the list; this feature links exercises to it.

**What exists today:**
- `exercises` records follow `exerciseSchema` (`lib/domain/exercise.ts`): `id`, `name`,
  `measurement`, `defaultRestSec`, `createdAt`, `updatedAt`. Writers: `createExercise` and
  `updateExercise` (`lib/db`, validated with `exerciseInputSchema`), and the finish write-back
  (`lib/db/finishSessionRecord.ts`), which parses the whole merged record with `exerciseSchema`
  but writes only `measurement` (and `defaultRestSec` to repair). Readers such as
  `listExercises` return records as stored, unparsed.
- The Dexie database is at `version(2)`; `exercises` is declared `"id"`, with no other index.
- `muscle_groups` records (`lib/domain/muscleGroup.ts`) have `id`, `name`, `createdAt`,
  `updatedAt`; eleven defaults are seeded once (ADR 0011). Other features refer to a group by
  `id`, never by name. `useMuscleGroupList` gives every group A-Z, live.
- `deleteMuscleGroup` (`lib/db/deleteMuscleGroup.ts`) is the single delete path, one transaction
  on `muscle_groups`. On `/settings/muscle-groups`, `Delete <name>` opens `ConfirmDialog` at
  once; the row shows `role="alert"` messages under it (`MuscleGroupDeleteDialog.tsx`).
- `/exercises` rows (`components/ExerciseList.tsx`) are links holding two lines: the name line
  (icon and name) and the defaults summary. `/workouts` rows show outlined badges
  (`badgeStyle`, `missingBadgeStyle` in `styles/controls.ts`, `WorkoutExerciseBadges.tsx`).
- Deleting an exercise is checked first, then confirmed (`DeleteExerciseSection.tsx`), with
  the check repeated inside the delete transaction.

**Modules this likely touches** (`docs/codemap.md`): `lib/domain/exercise.ts` (field and
save rule), `lib/domain/validateExerciseForm.ts` (form values and the new error),
`lib/db/createExercise.ts`, `lib/db/updateExercise.ts`, `lib/db/deleteMuscleGroup.ts`;
`components/ExerciseForm.tsx`, a new picker component (e.g. `MuscleGroupPicker.tsx`, so the
form stays within the 300-line limit), `NewExerciseScreen.tsx`, `EditExerciseScreen.tsx`,
`ExerciseList.tsx`, `hooks/useMuscleGroupDelete.ts`, `MuscleGroupDeleteDialog.tsx`; their
tests; `docs/codemap.md` and `docs/architecture.md` 4.3 (Open question 10).

## Scope
1. **The exercise field (owned by this feature; the contract later features use).**
   - `exercises` records gain one field, `muscleGroupIds`: an array of muscle group `id`s
     (UUID strings), no duplicates. Order carries no meaning; every display sorts by name.
   - **Stored schema** (`exerciseSchema`, and `exerciseInputSchema` it extends): the field is
     optional. Absent and `[]` both mean "no muscle groups" and are valid, so every exercise
     stored before this feature, and the finish write-back of such an exercise, stays valid.
     A value that is not an array, holds a non-UUID or holds the same `id` twice is refused.
   - **Save rule** (domain, not only the form): a create or an edit through `createExercise`
     or `updateExercise` must carry at least one `id`, and every `id` must exist in
     `muscle_groups` at the moment of writing. There is no other upper bound: distinct
     existing `id`s cannot outnumber the groups.
   - **No Dexie version change.** The field is optional and not indexed, so the database stays
     at `version(2)` (architecture 4.2: additive steps first). Lookups by group scan
     `exercises` in memory, as name sorting already does.
   - **Bound by this contract:** `data-export-import` exports the field as stored and accepts
     absent or `[]`; `progress-dashboard` reads it, treating absent and `[]` alike. The finish
     write-back never writes this field (it already writes only `measurement` and rest).
2. **Writes (`lib/db`).**
   - `createExercise` and `updateExercise` validate with the save rule, and their transactions
     also cover `muscle_groups`: if any chosen `id` no longer exists, nothing is written and
     they report `missing-muscle-group`.
   - `updateExercise` replaces `muscleGroupIds`. A save whose name, defaults, rest and set of
     groups (compared as a set) are all unchanged still writes nothing, as today.
   - A saved record always holds the field; an old record gains it on its first save.
3. **Picker on the exercise form** (`/exercises/new` and `/exercises/edit`).
   - A `fieldset` with the legend `Muscle groups`, placed after `Rest (seconds)` and before
     `Save`: one checkbox per muscle group, labelled with the group's name, A-Z (`sortByName`),
     from the live list, so a group added, renamed or deleted in another window shows at once.
   - On create no box is checked. On edit, the boxes of the stored `id`s are checked; a stored
     `id` with no group is not shown and is dropped on the next save. Likewise a checked group
     deleted meanwhile disappears and is not submitted.
   - With no muscle groups at all, the fieldset shows `No muscle groups yet.` and a link
     `Manage muscle groups` to `/settings/muscle-groups`.
   - `Save` with no box checked writes nothing and shows `Choose at least one muscle group.`
     below the fieldset; every checkbox gets `aria-invalid="true"` and `aria-describedby`
     pointing at it. Focus goes to the first invalid field in on-screen order (the picker is
     last), and to the first checkbox when the picker is that field. This also applies to
     editing an exercise stored with no groups (Open question 1).
   - `missing-muscle-group` from the write shows, in the same place,
     `A chosen muscle group no longer exists. Check your choice and save again.` and keeps
     every other value typed.
4. **Muscle groups on `/exercises`.** Each row gains a third line, after the summary: one badge
   (`badgeStyle`) per muscle group of the exercise, names A-Z (`sortByName`), wrapping onto more
   lines. An `id` with no group is not shown. An exercise with no shown group gets one badge
   `No muscle groups` (`missingBadgeStyle`), so the exercises still to link stand out. Badges
   are plain text inside the row link, part of its accessible name. Renames show live. The
   `Filter exercises` field still matches exercise names only.
5. **Delete block on `/settings/muscle-groups`** (`muscle-group-management` Scope item 7).
   - `deleteMuscleGroup`'s transaction also covers `exercises`. If any exercise's
     `muscleGroupIds` holds the group's `id`, nothing is deleted and it reports `in-use` with
     those exercises' names, A-Z (`sortByName`).
   - `Delete <name>` first checks: if the group is in use, no dialog opens; the row shows, as
     `role="alert"`, `This muscle group is used by these exercises: <names>. Remove it from
     them first.` (names joined with `, `) and focus stays on `Delete <name>`. Otherwise the
     dialog opens as today. If confirming meets `in-use` (an exercise was linked meanwhile),
     the dialog closes, the same message shows and focus returns to `Delete <name>`.
   - Finished sessions and history never block (they hold no muscle groups).

## Out of scope
Boundaries with other backlog features:
- **`progress-dashboard`** owns every statistic per muscle group: how an exercise with several
  groups counts, what exercises with no groups do, and how past sessions map to groups
  (Open question 2). This feature only provides the field of Scope item 1.
- **`data-export-import`** owns exporting and importing `muscleGroupIds`, bound by Scope item 1,
  including what an import does with an `id` that matches no group in the same file.
- **`unreadable-exercise-records`** owns stored exercises that fail `exerciseSchema`, now also
  for a malformed `muscleGroupIds`. This feature only keeps such a record from crashing the
  `/exercises` badges (Edge cases).
- **`muscle-group-management`** keeps its screen; this feature changes only its delete flow.

Minimum-scope calls for this iteration (Herald's own):
- Primary versus secondary groups, or a weight per group.
- Backfilling existing exercises: no automatic, bulk or guided assignment (Open question 1).
- Filtering or grouping `/exercises`, the workout `ExercisePicker` or Home by muscle group.
- Showing muscle groups in a session, in history, on `/workouts` or on Home.
- Snapshotting muscle groups into `workout_sessions` (Open question 2).
- Creating a muscle group from the exercise form; an unsaved-changes prompt when following
  `Manage muscle groups` from the form.
- An index on `muscleGroupIds` or any other Dexie schema change.

## Acceptance criteria
Fixture: injected clock `2026-12-18T10:00:00.000Z`; `fake-indexeddb`, which holds the eleven
seeded groups. Criterion 1 is unit tests, 2-5 component tests unless marked; "device" means
Chrome on the developer's Android phone, in the installed app.

1. **Field, save rule and writes.** `exerciseSchema` accepts a stored exercise without
   `muscleGroupIds`, with `[]`, and with the `id`s of `Peito` and `Tríceps`; it refuses
   `"Peito"` (not an array), `["bench"]` (not a UUID) and the same UUID twice. `createExercise`
   with name `Bench press`, load 10, reps 10, rest 90 and `muscleGroupIds` = [`Peito`'s `id`]
   stores those values; with `[]` it throws a validation error and stores nothing; with an `id`
   deleted beforehand it reports `missing-muscle-group` and stores nothing. `updateExercise`
   with the same values plus `Tríceps` stores both `id`s and a later `updatedAt`; repeating the
   same save with the `id`s in the other order writes nothing (`updatedAt` unchanged). After a
   session with `Bench press` is finished, its stored `muscleGroupIds` is unchanged, and an
   exercise stored without the field finishes and still passes `exerciseSchema`. A
   version-2 database stays at `verno` 2.
2. **Create.** On `/exercises/new` the `Muscle groups` fieldset lists the eleven groups A-Z
   (`Abdômen (Core)` first, `Tríceps` last), none checked, after `Rest (seconds)`. Entering
   `Bench press`, load `10`, checking `Peito` and `Tríceps` and pressing `Save` stores both
   `id`s and returns to `/exercises`. With none checked, `Save` stores nothing, shows
   `Choose at least one muscle group.` below the fieldset, every checkbox has
   `aria-invalid="true"`, and focus is on `Abdômen (Core)`. With all groups deleted
   beforehand, the fieldset shows `No muscle groups yet.` and a `Manage muscle groups` link to
   `/settings/muscle-groups`. A group added directly in the database appears with no reload.
3. **Edit, including exercises stored before this feature.** Editing an exercise linked to
   `Peito` shows only `Peito` checked; unchecking it, checking `Costas` and saving stores
   only `Costas`'s `id`. An exercise stored without `muscleGroupIds` opens with nothing
   checked; `Save` with no change stores nothing and shows `Choose at least one muscle
   group.`; checking `Peito` and saving stores the field. A group deleted directly in the
   database while the form is open and checked: `Save` with it as the only choice shows the
   required message; with a second group checked, a delete between the form's read and the
   write shows `A chosen muscle group no longer exists. Check your choice and save again.`
   This criterion changes `exercise-management`'s behaviour that saving with no changes is
   always allowed, for exercises with no group only.
4. **`/exercises` rows.** An exercise linked to `Tríceps` and `Peito` shows a third line with
   the badges `Peito`, `Tríceps`, in that order; one with no field shows the single badge
   `No muscle groups`. After `Peito` is renamed `Chest` directly in the database, the row
   reads `Chest`, `Tríceps` with no reload. Typing `Peito` into `Filter exercises` matches no
   exercise named otherwise.
5. **Delete block.** With `Bench press` and `Dips` linked to `Tríceps`, `Delete Tríceps` opens
   no dialog, deletes nothing and shows `This muscle group is used by these exercises: Bench
   press, Dips. Remove it from them first.` as `role="alert"`, with focus on `Delete Tríceps`.
   After both exercises are deleted, `Delete Tríceps` opens the dialog and confirming deletes
   it. An exercise linked to `Peito` directly in the database while the `Delete "Peito"?`
   dialog is open: `Delete` deletes nothing, the dialog closes and the message names that
   exercise. A finished session holding an exercise never blocks the delete. *(unit test for
   `deleteMuscleGroup` reporting `in-use` with the names)*
6. **Existing tests, quality and device.** Only these existing assertions change, each because
   criteria 1-4 require it: successful saves in `components/NewExerciseScreen.test.tsx`,
   `components/EditExerciseScreen.test.tsx` and `components/ExerciseForm.test.tsx` check a
   group first; stored-record and form-value equalities gain `muscleGroupIds`
   (`NewExerciseScreen.test.tsx` 56, `EditExerciseScreen.test.tsx` 111,
   `lib/domain/validateExerciseForm.test.ts` 55, 77, 85, 457); inputs in
   `lib/db/createExercise.test.ts` and `lib/db/updateExercise.test.ts` carry a seeded group's
   `id`, with results at `createExercise.test.ts` 54 and `updateExercise.test.ts` 50 and 104
   gaining it; in `components/ExerciseList.test.tsx` the row texts (70-74, 272-274) gain the
   third line and the link's name and text (267-270) gain ` No muscle groups`. Every other
   assertion in those files, and every `muscle-group-management` test, stays. New UI uses
   `styles/tokens.ts` and `styles/controls.ts`, each checkbox row and the link are at least
   `sizing.touchTarget` tall, every state above passes the existing `vitest-axe` check, and all
   UI text is English. On the device, after updating from the current build, existing
   exercises show `No muscle groups`; in airplane mode, linking one to two groups, seeing them
   on `/exercises` after closing and reopening the app, and the delete block all work.
   *(manual on the device for the last sentence)*

## Edge cases
- **Double tap on `Save` or `Delete <name>`.** One write or one check only (existing guards).
- **Two windows.** Window A deletes an unused group while window B's form has it checked: the
  box disappears live in B, and B's write, which re-checks inside its transaction, reports
  `missing-muscle-group` if it raced. B links an exercise while A confirms the delete: A's
  transaction sees the link and blocks. The two transactions share `exercises` and
  `muscle_groups`, so one always sees the other's result.
- **All groups deleted.** No exercise can be created or saved until a group exists; the form
  says so and links to the screen. Following the link discards what was typed (no prompt,
  as in `exercise-management`).
- **Dangling `id`** (only via DevTools or a future import bug): not shown on `/exercises` or in
  the form, dropped on the next save, and it does not block any delete.
- **Malformed `muscleGroupIds`** in a stored record (not an array, or non-string entries):
  `/exercises` treats it as no groups and shows `No muscle groups`, never crashing. Saving
  the exercise from the edit form replaces it. Anything more is `unreadable-exercise-records`.
- **Long or many names.** A 40-character group name and an exercise linked to all eleven
  groups wrap within the row (`wrapTextStyle`); a block message naming 30 exercises wraps.
- **Unicode and markup in group names** (`<b>Chest</b>`, `Glúteos`): shown as React text.
- **Editing during a workout in progress.** Allowed; the session holds no muscle groups, and
  the finish write-back leaves `muscleGroupIds` alone.
- **Write failure.** `Couldn't save the exercise. Try again.` and `Couldn't delete the muscle
  group. Try again.` as today; nothing half-written.
- **Rollback to the previous build.** No Dexie version change, so the previous build opens the
  database: it ignores the field on read, and its edit writes only name, defaults and rest
  (`update`), so the field survives. Its muscle group screen deletes without the block,
  which can leave dangling `id`s, handled as above.

## Open questions / assumptions
**For the developer to confirm** (Herald's defaults are written into the Brief above):
1. **Exercises stored before this feature.** Default: no backfill; they keep no groups,
   `/exercises` marks them `No muscle groups`, and their next save requires at least one
   group (so a plain "Save" without changes is refused until one is chosen). Alternatives:
   (a) allow saving such an exercise without groups as long as nothing else changed, making
   "one or more" apply to new exercises only; (b) a one-time assignment screen, a separate
   backlog entry.
2. **Muscle groups in history (for `progress-dashboard`).** Default: sessions do not snapshot
   muscle groups; `progress-dashboard` maps past sets to groups through the exercise's
   current `muscleGroupIds`. Consequence: sets of a deleted exercise drop out of per-group
   statistics, and changing an exercise's groups re-attributes its whole history. Every
   session finished before a snapshot exists lacks one either way. Alternative: snapshot the
   `id`s into each `workout_sessions` entry at start (an optional field, no version change),
   as its own slice (e.g. `session-muscle-group-snapshot`) before `progress-dashboard`; adding
   it here would exceed one Artificer pass.

**Herald defaults that stand** ("no Guild coverage — used judgment"):
3. **Picker as checkboxes in the form**, not a modal like the workout `ExercisePicker`: eleven
   to a few dozen short names fit inline, and checkboxes need no new interaction pattern.
   Placed last, after `Rest (seconds)`, so focus order for the existing fields is unchanged.
4. **No primary/secondary role** and no weighting; every linked group counts the same.
5. **Save rule in the domain, absent allowed in storage**: the minimum binds the only two
   writers that set the field (create, edit); the stored schema accepts none so legacy data,
   the write-back and a future import stay valid.
6. **No Dexie version change and no `*muscleGroupIds` index**; at personal scale a scan is
   enough. An index later is an additive `version(3)` with an upgrade test.
7. **Delete check before the dialog**, like `Delete exercise`, rather than only on confirm.
8. **Display:** badges on a third row line, A-Z, and a `No muscle groups` badge for unlinked
   exercises; the filter stays on exercise names.
9. **Wording** of the legend, the required, missing and blocked messages, and the badge.
10. **Docs follow-up.** `docs/architecture.md` 4.3 (`exercises`: optional `muscleGroupIds`,
    referencing `muscle_groups` by `id`) and `docs/codemap.md` (a feature line) should name
    this, but both files are at their size limits (300 and 150 lines): Artificer must
    shorten elsewhere in the same change. No ADR expected (no schema version, no new
    pattern); Loremaster's call. Herald has not edited either file.
11. **Size.** Checked against "Feature size: one Artificer pass": six criteria, no new route
    or screen, no new `/lib` module (new files only in existing folders), and no part useful
    alone (the delete block is needed the moment links exist, and the display without the
    picker shows nothing). Kept whole; it is at the limit on criteria, so any addition, such
    as Open question 2's snapshot, means a separate slice.
