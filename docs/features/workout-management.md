# Feature Brief: workout-management

Written by Herald (Feature Brief Mode) during
`/quest-forge workout-management`. Backlog entry:
`docs/feature-backlog.md`, **workout-management**. Approved at Herald's
Checkpoint with one change: each workout item stores a planned number of
sets (`plannedSets`), decided by the developer (Open question 1).

## Title
Workout management: create, edit, delete and list workouts, each an
ordered list of exercises chosen from the exercise library.

## Context
The Quest Brief's "Plan" capability is a personal library of exercises
*and* of workouts built from them (Quest Brief, Scope; acceptance criterion
2, step 2). This feature builds the workout side: the `workouts` data
contract that `workout-session` starts from, `exercise-management` already
reads to block deletes, and `data-export-import` will export. It runs
inside the existing app shell from `pwa-offline-shell` and reuses the
screens, components and patterns `exercise-management` introduced.

## Scope
Structural decisions come from `docs/architecture.md` sections 2.1, 3 and
4.3 and are not repeated here.

1. **Workout record and schema (the contract other features rely on).**
   - One Zod schema in `/lib/domain` is the single source of truth for a
     valid workout. The TypeScript type is inferred from it. The fields are
     exactly those of architecture 4.3: `id`, `name`, `items`, `createdAt`,
     `updatedAt`. `items` is an ordered array of
     `{ id, exerciseId, plannedSets }`: `id` and `exerciseId` are UUIDs,
     and `plannedSets` is a whole number from 1 to 20, the number of sets
     this exercise has *in this workout* (the same exercise may have a
     different count in another workout). Array order is the workout's
     exercise order. There is no per-item load, reps, duration or rest;
     those stay global exercise defaults (Open questions 1 and 2).
   - `plannedSets` is the only per-item value. It is a plan for the
     workout, not an exercise default: finishing a session never writes it
     back.
   - **Compatibility with `exercise-management`.** That feature's delete
     check reads only `workouts[].name` and `workouts[].items[].exerciseId`
     (`lib/domain/exerciseDeleteBlockers.ts`). Both keep exactly that name,
     type and meaning. The stored `name` is the normalised name (scope
     item 5), so the blocked-delete message shows what the workout list
     shows.
   - The schema enforces the rules in scope item 5 that need no other
     record: name length after normalisation, 1 to 30 items, `plannedSets`
     a whole number from 1 to 20 on every item, and no `exerciseId`
     appearing twice in one workout. `data-export-import`'s
     import validation is bound by the same schema. Name uniqueness and
     "every `exerciseId` exists" depend on other records, so the
     repository checks them inside the write transaction instead.
   - The `workouts` table in `lib/db/storvaDatabase.ts` is typed with this
     record instead of the bare `StoredRecord`. No Dexie version change is
     expected; the list is sorted in memory (Open question 11).
   - Repository functions in `/lib/db`: list all, get by id, create,
     update, delete (with the blocker check of scope item 7). All writes go
     through the existing timestamp hooks.
   - **Item ids.** A newly added item gets a new UUID and `plannedSets` 3.
     Reordering keeps each item's `id` and `plannedSets`. Removing an
     exercise and adding it again creates a new item with a new `id` and
     `plannedSets` back at 3. Saving an edit keeps the `id` of every item
     that was not removed.
2. **Routes** (static, per architecture 2.1):
   - `/workouts` — the list;
   - `/workouts/new` — the create form;
   - `/workouts/edit?id=<id>` — the edit form, which also holds Delete.

   Each screen has a `Home` link at the top (`ScreenNav`, as on the
   exercise screens). The create and edit screens also have a
   `Back to workouts` link.
3. **Workout list (`/workouts`).**
   - Heading `Workouts` and a `New workout` link-button to
     `/workouts/new`.
   - One row per workout, sorted by name A-Z, case-insensitive (the
     existing `compareNames`). Each row is a link to that workout's edit
     screen and shows:
     - the name;
     - a summary line: `<n> exercises · <names>`, where `<names>` are the
       workout's exercise names in workout order, joined with `, `, for
       example `3 exercises · Bench press, Squat, Running`. One item reads
       `1 exercise · Bench press`. An item whose exercise no longer exists
       shows `Missing exercise` in its place (scope item 8).
     - Planned sets are **not** shown in the list summary. Adding them
       per exercise (`Bench press 3 sets, Squat 4 sets, ...`) would make
       the line too long to scan on a phone. They are shown on the edit
       screen, one per row (scope item 4).
   - No filter box (Open question 9).
   - **Empty state**: `No workouts yet.` plus the `New workout`
     link-button.
   - The list updates live (Dexie live query) when a workout is created,
     edited or deleted, and when an exercise it uses is renamed, including
     from another storva window.
   - Load failure: `Couldn't load your workouts. Reload storva to try
     again.` (`role="alert"`), matching the exercise list.
4. **Create and edit form.** One form component used by both screens.
   - **Name** — text field (`TextField`).
   - **Exercises** — a section headed `Exercises`, showing the chosen
     exercises as an ordered list. Each row shows:
     - its position (`1.`, `2.`, ...), the exercise name and its defaults
       summary (the existing `formatExerciseSummary`, for example
       `12.5 kg x 10 reps · rest 90s`);
     - a **`Sets` stepper**: a `−` button, a numeric text field showing
       the planned sets, and a `+` button, in one line (details below);
     - three buttons: `Move up`, `Move down`, `Remove`. Their accessible
       names start with the visible label and then name the exercise
       (WCAG 2.5.3 Label in Name), for example `Move up, Bench press`,
       `Move down, Bench press`, `Remove Bench press`. `Move up` is
       disabled on the first row and `Move down` on the last.
   - **Planned sets (`Sets` stepper).** Chosen over a bare numeric field
     because the usual change is one or two sets up or down, which is one
     thumb tap each, while typing stays possible for a bigger jump.
     - The field has the visible label `Sets` and the accessible name
       `Sets for <exercise name>`. It uses `inputMode="numeric"`. A new row
       starts at 3.
     - `−` and `+` are native buttons, each at least `sizing.touchTarget`,
       with accessible names `Fewer sets for <exercise name>` and
       `More sets for <exercise name>`. They change the value by 1. `−` is
       disabled at 1 and `+` at 20.
     - If the field holds something that is not a whole number from 1 to
       20 (empty, `abc`, `0`, `25`), `−` and `+` first replace it: empty or
       non-numeric becomes 3, then steps; a number out of range is clamped
       into 1-20, then steps (still never going outside 1-20).
     - A typed value is validated on `Save` (scope item 5). The error is
       shown directly below that row's stepper, linked to the field with
       `aria-describedby`, and the field gets `aria-invalid="true"`.
     - Surrounding spaces and leading zeros are accepted (`04` is 4);
       anything else that is not plain digits is invalid (Edge cases). A
       value is never changed silently except by `−` or `+`.
   - **Reordering** uses those buttons, not drag and drop (Open question
     4). After a move, focus stays on the same button of the moved row, so
     repeated taps keep moving the same exercise. A polite live region
     announces `<name> moved to position <p> of <n>.`
   - **Remove** takes the row out immediately, with no confirmation,
     because nothing is saved until `Save`. Focus moves to the next row's
     `Remove`, or the previous row's if it was the last, or to
     `Add exercise` if the list is now empty.
   - With no exercises chosen yet, the section shows
     `No exercises added yet.`
   - **`Add exercise`** button below the list, opening the exercise picker
     (scope item 6). It is disabled when the workout already has 30
     exercises, with the hint `A workout can have at most 30 exercises.`
   - **`Save`** validates the form (scope item 5). If it is valid, it
     writes the record and returns to `/workouts`. If not, nothing is
     written and the errors are shown (scope item 5).
   - Edit opens with the stored name and items in stored order. Saving
     with no changes is allowed and just returns to the list. Saving with
     the name unchanged never fails the uniqueness check, even for a name
     another workout shares after an import (scope item 5).
   - **Empty library.** When there are no exercises at all, `/workouts/new`
     shows `You need at least one exercise to build a workout.` and a
     `Go to exercises` link to `/exercises`, instead of the form.
   - **Workout in progress.** When a `workout_sessions` record with
     `status: "in-progress"` has `workoutId` equal to this workout's `id`,
     the edit screen shows the note `This workout is in progress. Changes
     apply the next time you start it.` (`role="status"`). Editing and
     saving are still allowed (scope item 9).
5. **Validation rules and visible errors** (Security Guild's
   input-validation rule; Quest Brief criterion 10). Same presentation as
   `exercise-management` scope item 6: each message directly below its
   field or section, linked with `aria-describedby`, `aria-invalid="true"`
   on an invalid name input, and focus moved to the first invalid field
   after a failed `Save`.

   | Field | Rule | Message (exact text) |
   |---|---|---|
   | Name | Required. Trimmed, internal whitespace runs collapsed to one space (the same normalisation as exercise names), then checked and saved. | `Enter a name.` |
   | Name | 1 to 60 characters after normalisation, counted in code points. | `Name must be 60 characters or fewer.` |
   | Name | Unique among workouts, compared case-insensitively after normalisation. Accents are not folded. Checked only when the name changes: if the normalised name is identical, character for character, to the workout's stored name, the check is skipped and the save is allowed even if another workout has the same name (only possible through an import) and even if items or sets changed. A changed name, including a case-only change, is checked against every *other* workout, ignoring this one. | `A workout with this name already exists.` |
   | Exercises | At least one. | `Add at least one exercise.` |
   | Exercises | At most 30. | `A workout can have at most 30 exercises.` |
   | Exercises | Every chosen exercise still exists when saving. | `Remove the missing exercises before saving.` |
   | Sets (per row) | Required. | `Enter the number of sets.` |
   | Sets (per row) | A whole number from 1 to 20 (`0`, `21`, `2.5`, `abc` all fail). | `Sets must be a whole number from 1 to 20.` |

   Workout names and exercise names are separate namespaces: a workout
   may be called `Squat` while an exercise is also called `Squat`. For an
   error in the Exercises section, focus moves to `Add exercise` (at least
   one), or to the first missing row's `Remove` button (missing
   exercises). A `Sets` error is shown under its own row, and each invalid
   row shows its own message; focus moves to the first invalid `Sets`
   field. The order for "first invalid" is: name, then the Exercises
   section, then the `Sets` fields top to bottom. The "no duplicate exercise" rule is never shown as a
   message in the form, because the picker cannot add a duplicate (scope
   item 6); the schema still rejects it for any other writer.
6. **Exercise picker.** Opened by `Add exercise`, as a modal on the native
   `<dialog>` (the pattern `ConfirmDialog` already uses).
   - Heading `Add exercises`, a `Filter exercises` text field (the
     existing `filterExercisesByName`: case-, accent- and
     whitespace-insensitive), and every exercise in the library, A-Z, each
     as a button showing its name and defaults summary.
   - Tapping an exercise appends it to the end of the workout's list with
     `Sets` 3. The picker stays open, so several exercises can be added in a row, in tap
     order.
   - An exercise already in the workout stays in the picker list but is
     disabled and marked `Added`. The picker also disables every
     not-yet-added exercise once the workout has 30. While it does, the
     dialog shows the hint `A workout can have at most 30 exercises.`
     (the same text as the `Add exercise` hint) above the list, and each
     of those unavailable rows references it with `aria-describedby`. The
     hint disappears if the count drops below 30.
   - A filter with no matches: `No exercises match "<text>".`
   - `Done` closes the picker, as do Escape and the system back gesture.
     Focus returns to `Add exercise`. The filter is cleared each time the
     picker opens.
   - The picker lists exercises live, so one created or deleted in another
     window appears or disappears.
7. **Delete.** A `Delete workout` button on the edit screen.
   - **Blocked while in progress.** If a `workout_sessions` record with
     `status: "in-progress"` has `workoutId` equal to this workout's `id`,
     nothing is deleted and the message `This workout is in progress.
     Finish or discard it first.` is shown (`role="alert"`).
   - **Otherwise, confirm then delete.** `ConfirmDialog` reads
     `Delete "<name>"? This can't be undone. Past sessions of this workout
     stay in your history.` with `Delete` and `Cancel`. `Delete` removes
     the workout record permanently and returns to `/workouts`. `Cancel`
     closes the dialog and changes nothing.
   - **History never blocks deletion and is never changed by it.**
     Finished sessions keep their `workoutName` snapshot, and their
     `workoutId` is allowed to dangle (architecture 4.3).
   - **Exercises are never deleted or changed** by deleting a workout.
     Afterwards, an exercise used only by that workout is no longer
     blocked from deletion.
   - The in-progress check and the delete run in one Dexie transaction
     over `workouts` and `workout_sessions`. That check reads only
     `status` and `workoutId` from session records.
8. **Missing exercises in a workout.** Exercise deletion is blocked while a
   workout uses the exercise, so the app itself never leaves a workout
   pointing at a deleted exercise. One can still arrive through an import
   (architecture 4.5 allows dangling `exerciseId`s), or through the
   two-window race in Edge cases. In that case:
   - the list summary and the form row show `Missing exercise`, with no
     defaults summary;
   - the form row keeps its `Sets` stepper (with its stored value) and its
     `Move up`, `Move down` and `Remove` buttons;
   - `Save` is refused with `Remove the missing exercises before saving.`
     until every missing row is removed;
   - nothing crashes, and the stored record is not changed until the
     developer saves.
9. **Edits never reach an in-progress session.** This feature only writes
   the `workouts` record. A running session works from its own copy of the
   exercise list taken when it started (architecture 4.3, `workout_sessions`
   snapshots), so renaming a workout, reordering, adding or removing
   exercises, or changing planned sets during a session changes nothing in
   that session or in history. `plannedSets` is read by `workout-session`
   only when a session starts: each exercise starts with that many sets. This is a contract `workout-session` must honour (Out of
   scope).
10. **Unknown or missing id.** `/workouts/edit` with no `id`, or with an id
    that does not exist (for example after it was deleted in another
    window), shows `Workout not found.` and a `Back to workouts` link. It
    writes nothing. A `Save` or `Delete` on a form whose workout was
    deleted in another window meanwhile writes nothing and shows the same
    message.
11. **Navigation entry from Home.** Home's `Main` navigation gets a
    `Workouts` link to `/workouts`, placed first, before `Exercises` and
    `Settings`.
12. **Pure logic in `/lib`, thin hooks in `/hooks`** (architecture 3). This
    covers name normalisation and uniqueness (generalising the existing
    exercise helpers where that avoids duplication, not copying them),
    form validation including parsing `Sets`, the `−` / `+` step and clamp
    rule, moving an item up or down, adding and removing
    items, the picker's "added / at limit" state, the list summary text,
    resolving items to exercises (including missing ones), and the
    delete-blocker check. UI reuses `TextField`, `FieldError`,
    `ConfirmDialog`, `ScreenNav`, `styles/controls.ts`, `useLiveQuery` and
    the exercise formatting helpers.

## Out of scope
Boundaries with other backlog features (Herald's minimum-scope calls, to
confirm at the Checkpoint):
- **`workout-session`** owns everything about running a workout: the
  `Start` action and where it appears (Home, the workout list or the edit
  screen), creating each exercise's sets at start, whether sets can be
  added or removed during a session (Open question 1), the session schema,
  copying the workout's exercises into the session at start, resuming or
  discarding an in-progress session, and default write-back. This feature
  relies on two session fields only: `status` and `workoutId` (scope items
  4 and 7). `workout-session` must:
  - start each exercise with exactly the item's `plannedSets` sets (the
    developer's decision, Open question 1);
  - write `workoutId` on every session it starts;
  - not read the workout again after starting (scope item 9);
  - never write `plannedSets` back to the workout when a session ends.
- **`workout-history`** owns showing past sessions, including the
  `workoutName` snapshot of a workout that was later renamed or deleted,
  and any "last time you did this workout" view. This feature never writes
  `workout_sessions`.
- **`data-export-import`** owns exporting and importing workouts. It
  validates imported workouts with this feature's schema (scope item 1)
  and decides whether to reject duplicate workout names in a file. A
  dangling `exerciseId` from an import is handled by scope item 8.
- **`exercise-management`** keeps owning the exercise library and its
  blocked-delete message. This feature does not change that message or add
  links from it to the workouts that block it (Open question 12). Removing
  an exercise from a workout, which that message asks for, is done here
  through the edit form.
- **`rest-timer`**: nothing. Rest stays a global exercise default.

Decided by the developer (Quest Brief and earlier Checkpoints):
- Per-workout values of any default: load, reps, duration and rest are
  held only on the exercise, globally, never on a workout item. The one
  per-item value is the planned number of sets, which the developer
  decided varies from workout to workout (Open question 1).
- Load units other than kilograms, and rest entered or shown in any unit
  other than seconds. This feature displays both through the existing
  exercise formatting helpers only.

Minimum-scope calls for this iteration (Herald's own):
- Target reps, notes or any per-item data other than `plannedSets`
  (Open question 1).
- Planned sets in the workout list summary (scope item 3).
- The same exercise twice in one workout, supersets, circuits or grouped
  exercises (Open question 2).
- Drag-and-drop reordering (Open question 4).
- Duplicating a workout, workout templates, folders, tags, favourites,
  manual ordering of the workout list, a filter on the workout list.
- Creating a new exercise from inside the picker. The empty-library
  screen links to `/exercises` instead.
- Soft-delete, archive or undo after deleting a workout.
- A "discard unsaved changes?" prompt when leaving the form, matching
  `exercise-management`.
- Scheduling workouts (days of the week, a programme or a rotation).

## Acceptance criteria
"Device" means Chrome on the developer's Android phone, in the installed
app. Criteria marked *(test)* are verified by Sentinel's automated tests
rather than on the device.

**Navigation and list**
1. Home shows a `Workouts` link first, then `Exercises`, then `Settings`.
   Tapping it opens `/workouts`. Every workout screen has a working `Home`
   link, and the create and edit screens a working `Back to workouts` link.
2. With no workouts, `/workouts` shows `No workouts yet.` and a
   `New workout` link-button to `/workouts/new`.
3. With workouts `push day`, `Legs` and `Full body`, the list shows them in
   the order `Full body`, `Legs`, `push day`. A workout of `Bench press`,
   `Squat` and `Running` (in that order) shows
   `3 exercises · Bench press, Squat, Running`. A one-exercise workout
   shows `1 exercise · <name>`. Tapping a row opens its edit screen.
   *(test for sort and summary, including the singular)*
4. Renaming exercise `Squat` to `Back squat` on `/exercises` updates the
   summary of every workout using it on `/workouts`, with no reload.
   *(test)*

**Create and edit**
5. On `/workouts/new`, entering name `Push day`, adding `Bench press` then
   `Running` through the picker and tapping `Save` returns to the list,
   which shows `Push day` / `2 exercises · Bench press, Running`. The
   stored record matches scope item 1: a UUID `id`, `name` `"Push day"`,
   `items` with two entries in that order, each with its own UUID `id`, the
   right `exerciseId` and `plannedSets` 3, no other item fields, and
   ISO 8601 `createdAt` / `updatedAt`. *(test for the stored shape)*
6. In the picker, tapping `Bench press`, `Squat` and `Running` without
   closing it adds all three in that order. After a tap, that exercise's
   button is disabled and marked `Added`. Typing `SQU` in the picker's
   filter leaves only `Squat`. `Done` and Escape close the picker and
   return focus to `Add exercise`. *(test)*
7. With items `A`, `B`, `C`, tapping `Move up, C` gives `A`, `C`, `B`, keeps
   focus on `Move up, C`, and announces `C moved to position 2 of 3.`
   Every move button's accessible name has the form `Move up, <exercise
   name>` or `Move down, <exercise name>`.
   `Move up` is disabled on the first row and `Move down` on the last.
   After `Save`, the stored `items` are in the new order and each keeps its
   original item `id` and `plannedSets`. *(test)*
8. Removing `B` from `A`, `B`, `C` and saving stores `A`, `C` with their
   original item `id`s. `B` is not deleted from the exercise library.
   *(test)*
9. Editing `Push day` to name `Push day (heavy)` saves it, keeps the same
   `id` and `createdAt`, and moves `updatedAt` forward. Name
   `  Push   day  ` is saved as `Push day`. *(test)*
10. **Planned sets.** Each exercise row has a `Sets` stepper (`−`, a
    numeric field, `+`) that starts at 3 for a newly added exercise.
    Tapping `+` twice on `Bench press` shows 5; tapping `−` from 2 shows 1
    and disables `−`; at 20, `+` is disabled. Typing `12` and saving stores
    `plannedSets` 12 for that item only. With `Bench press` at 3 sets in
    `Push day` and 5 sets in `Full body`, both values are stored and shown
    independently. The stepper's buttons and field have the accessible
    names of scope item 4. Planned sets do not appear in the `/workouts`
    list summary. *(test)*
10a. The workout form has no field for load, reps, duration or rest. The
    row of a load-based exercise shows its stored defaults (for example
    `10 kg x 10 reps · rest 90s`), and editing those defaults on
    `/exercises` changes what that row shows. *(test)*
11. With no exercises in the library, `/workouts/new` shows
    `You need at least one exercise to build a workout.` and a
    `Go to exercises` link, and no form.

**Validation (Security Guild input-validation rule)**
12. Each of these submissions saves nothing, shows the listed message, and
    moves focus as described in scope item 5 *(test for every row)*:

    | Input | Message |
    |---|---|
    | Name empty or only spaces | `Enter a name.` |
    | Name of 61 characters | `Name must be 60 characters or fewer.` |
    | Name `PUSH DAY` when `Push day` exists | `A workout with this name already exists.` |
    | No exercises added | `Add at least one exercise.` |
    | A row whose exercise no longer exists | `Remove the missing exercises before saving.` |
    | A row's `Sets` field empty | `Enter the number of sets.` (below that row) |
    | A row's `Sets` field `0`, `21`, `2.5` or `abc` | `Sets must be a whole number from 1 to 20.` (below that row, `aria-invalid="true"` on that field) |

13. Renaming `Push day` to `Push Day` is accepted; it is not a duplicate of
    itself. A workout named `Squat` is accepted when an exercise named
    `Squat` exists. With two stored workouts both named `Legs` (seeded, as
    an import could create): saving either one with its name unchanged is
    accepted, including after changing its exercises or sets; renaming one
    to `Push day` when `Push day` exists is refused with
    `A workout with this name already exists.`; renaming one to the free
    name `Legs B` is accepted. *(test)*
14. With 30 exercises in the form, `Add exercise` is disabled and shows
    `A workout can have at most 30 exercises.` With 29 exercises, adding
    a 30th in the open picker disables every not-yet-added row and shows
    the same text as a visible hint inside the dialog; each of those rows
    has `aria-describedby` pointing at that hint. *(test)*
15. The domain schema, called directly, rejects a workout with 0 items, 31
    items, the same `exerciseId` twice, a non-UUID item `id` or
    `exerciseId`, an item with `plannedSets` missing, 0, 21 or 2.5, or a
    name over 60 characters, so an import cannot store them. It accepts
    `plannedSets` 1 and 20. *(test)*

**Delete**
16. Deleting a workout with no in-progress session shows the confirmation
    text of scope item 7. `Cancel` changes nothing. `Delete` removes the
    record and returns to the list, where the row is gone. Its exercises
    are unchanged, and an exercise used only by that workout can now be
    deleted on `/exercises`. *(test for the stored result)*
17. With a seeded `workout_sessions` record with `status: "in-progress"`
    and this workout's `workoutId`, `Delete workout` deletes nothing and
    shows `This workout is in progress. Finish or discard it first.`, and
    the edit screen shows the in-progress note of scope item 4. With only
    `finished` sessions for this workout, delete is allowed, and those
    session records are unchanged afterwards. An in-progress session for a
    *different* workout blocks nothing. *(test with `fake-indexeddb`; on
    the device, a record can be seeded through DevTools > Application >
    IndexedDB until `workout-session` exists)*

**Contracts with other features**
18. After saving a workout that contains an exercise, `exercise-management`'s
    `Delete exercise` on that exercise is blocked with
    `This exercise is used by these workouts: <workout name>. Remove it
    from them first.` After removing the exercise from that workout and
    saving, the same delete is allowed. *(test across both features'
    repository functions)*

**Edge states**
19. `/workouts/edit` with no `id`, or an unknown `id`, shows
    `Workout not found.` and a `Back to workouts` link, and writes nothing.
    *(test)*
20. A stored workout whose item references a non-existent exercise shows
    `Missing exercise` in the list summary and in the form row, keeps that
    row's `Remove` button, and does not crash. *(test)*
21. In airplane mode, after the app has been opened once online,
    `/workouts`, `/workouts/new` and `/workouts/edit?id=<id>` work for a
    cold launch, in-app navigation and a normal reload, with no Console
    errors and no failed requests (`pwa-offline-shell` criterion 2,
    extended to these routes). Creating, editing and deleting a workout
    made of exercises works the whole time. This covers Quest Brief
    criterion 2, step 2.
22. Workouts created on the device are still listed, with the same
    exercises in the same order and the same planned sets, after the app is closed and the phone
    restarted (Quest Brief criterion 3, for workouts).

**Quality**
23. All new UI uses `styles/tokens.ts` values (through `styles/controls.ts`
    where a shared style exists) and meets the UX/Frontend Guild's
    accessibility baseline: `vitest-axe` assertions in each new
    component's tests, a Lighthouse Accessibility score of at least 90,
    labelled inputs, native `<button>` elements, and touch targets of at
    least `sizing.touchTarget`, including each `Move up`, `Move down`,
    `Remove`, `−` and `+` button. Validation errors and the blocked-delete
    message use `role="alert"`. The exercise picker, the move-button
    reordering and the `Sets` stepper are new interactive patterns: each
    gets one screen-reader and keyboard spot check logged in
    `docs/accessibility.md`.
24. All UI text is in English, per the Code Style Guild's "Language" rule.
    The logic in scope item 12 lives in `/lib` and meets the Testing/QA
    Guild's `/lib` coverage and edge-case rules.

## Edge cases
- **Exercise deleted in another window while the form is open.** On
  `/workouts/new`, a picked exercise is not yet referenced by any stored
  workout, so another window can delete it. `Save` checks that every
  `exerciseId` exists inside the write transaction. If one is gone, nothing
  is written, the row turns into `Missing exercise`, and
  `Remove the missing exercises before saving.` is shown.
- **Duplicate name created in two windows at once.** The uniqueness check
  and the write run in one transaction, so the second `Save` gets
  `A workout with this name already exists.`
- **Workout deleted in another window** while its edit form is open:
  `Save` and `Delete` write nothing and show `Workout not found.` The list
  in the other window drops the row live.
- **Session started in another window** after this window's edit screen
  loaded: `Delete` re-checks inside the transaction and is blocked.
- **Double tap on `Save`, `Delete`, a picker row or a move button.** `Save`
  creates or updates only once and `Delete` attempts one delete (buttons
  disabled while the write runs, as in `ExerciseForm`). A fast double tap
  on a picker row adds the exercise once, because the row is disabled as
  soon as it is added. A double tap on `Move up` moves the item two
  places, which is expected.
- **Moving the only item.** With one item, both move buttons are disabled.
- **`Sets` typed out of range, then stepped.** `25` then `−` gives 19
  (clamped to 20, then stepped); `0` then `+` gives 2; `abc` or empty then
  `+` gives 4 (treated as 3, then stepped). See scope item 4.
- **`Sets` input oddities.** Surrounding spaces are trimmed, so ` 3 ` is
  3, and `04` is 4. After trimming, anything that is not plain digits
  (`+3`, `3.0`, `3,0`, `-1`) is
  `Sets must be a whole number from 1 to 20.`
- **Several invalid `Sets` rows.** Each shows its own message; focus goes
  to the first one. Fixing one row does not clear another row's message
  until the next `Save`.
- **Reordering or removing a row with an invalid `Sets` value.** The typed
  text and its message travel with the row; removing the row removes its
  message.
- **Double tap on `+` or `−`.** Changes the value by 2, which is expected;
  the value never passes 1 or 20.
- **Removing every item, then saving.** Rejected with
  `Add at least one exercise.`; the stored workout is unchanged.
- **All exercises already added.** Every picker row is disabled and
  marked `Added`; the picker still opens and closes normally.
- **Exercise renamed while the form is open.** The row shows the new name
  live; the stored item is unaffected, because it holds only the
  `exerciseId`.
- **Exercise defaults changed by a finished session** (`workout-session`'s
  write-back). The workout row and list summary just show the new values;
  the workout record does not change.
- **Unicode and markup in names** (`<b>Legs</b>`, emoji) are stored as
  typed and shown as plain text (architecture section 6; no
  `dangerouslySetInnerHTML`). An emoji counts as one character.
- **Very long input.** A pasted 10,000-character name is rejected with the
  length message and does not freeze the form. Long workout or exercise
  names wrap in the list and form rows rather than overflowing the screen.
- **Database blocked or still opening.** Workout screens never render
  before the shell's database guard reports the database open
  (`pwa-offline-shell` scope item 7).
- **Write failure** (for example storage quota exceeded). The form keeps
  its name and items and shows `Couldn't save the workout. Try again.`;
  nothing is half-written. A failed delete shows
  `Couldn't delete the workout. Try again.`
- **Large data.** With 100 workouts and 300 exercises, the list, the
  picker and its filter respond with no visible delay on the device; all
  sorting and filtering run in memory.
- **Planned sets edited during an in-progress session.** Saved normally;
  the running session keeps the set count it started with (scope item 9).
- **Imported record with a duplicate name or a dangling `exerciseId`.**
  Not an error in this feature: both workouts are listed (sorted by name,
  then stable), and dangling items follow scope item 8. Either duplicate
  can be edited and saved without changing its name (items and sets
  included); changing its name runs the normal uniqueness check, ignoring
  itself, so a taken name is refused and a free name works (scope item 5,
  criterion 13).

## Open questions / assumptions
Product calls the architecture and earlier Briefs left open. Items 1-9
were settled by the developer at Herald's Checkpoint and are now
**decisions**. Items 10-14 remain Herald's assumptions.

1. **Decision: each workout item stores a planned number of sets
   (architecture `[REVISIT: workout-management]`).** The developer: "the
   number of sets varies from workout to workout", so the same exercise
   may have a different set count in different workouts. Items are
   `{ id, exerciseId, plannedSets }`, with `plannedSets` a whole number
   from 1 to 20, 3 when an exercise is added through the picker, and
   edited per row with the `Sets` stepper (scope item 4). Load, reps,
   duration and rest stay global exercise defaults.
   `workout-session` starts each exercise with exactly the item's
   `plannedSets` sets. Whether sets can be added or removed during a
   session stays `workout-session`'s call. Planned sets are not shown in
   the workout list summary, to keep it readable (Herald's call, scope
   item 3). The 1-20 range and the pre-fill of 3 come from the Checkpoint;
   the control (a `−` / numeric field / `+` stepper) and its clamp rule
   are Herald's choice.
2. **Decision: the same exercise cannot appear twice in one workout
   (architecture `[REVISIT: workout-management]`).** The picker disables
   exercises already added, and the schema rejects duplicates. This keeps
   default write-back simple (one entry per exercise per session).
   Alternative: allow duplicates, for example a warm-up and a working block
   of the same exercise, which `workout-session` would then have to
   aggregate. Relaxing this later needs no data migration.
3. **Decision: empty workouts are not allowed.** At least 1 and at most 30
   exercises. Since an exercise can't be deleted while a workout uses it,
   a workout can't become empty behind the developer's back. 30 is
   Herald's choice, as a sanity bound for imports and the picker.
4. **Decision: reordering on a phone uses `Move up` / `Move down`
   buttons**, chosen over drag and drop: works with one thumb, needs no new dependency, is
   accessible by default, and is easy to test. Alternative: a drag handle
   (more fluid for long lists, but needs a library or custom touch
   handling, plus a keyboard fallback anyway).
5. **Decision: workout names are unique** among workouts, ignoring case and extra
   whitespace, with the same normalisation and 60-character limit as
   exercise names. Reason: the blocked-exercise-delete message and history
   identify workouts by name. Workout and exercise names do not collide
   with each other.
6. **Decision: deleting a workout** is a permanent hard delete after a
   confirmation, **blocked only while that workout's session is in
   progress** (matching how `exercise-management` treats an in-progress
   session). History is never blocked and never changed; it keeps its
   `workoutName` snapshot. Alternative: allow the delete during a session,
   since the session works from its own copy; rejected as surprising mid-
   workout.
7. **Decision: editing a workout during its in-progress session is
   allowed** and never affects that session (scope item 9), with an
   informational note on the edit screen. **Contract for
   `workout-session`:** it copies the workout's exercise list (including
   each item's `plannedSets`) into the session when the session starts,
   and writes `workoutId` on the session record.
8. **Decision: exercise picker** is a modal list with a filter; tapping adds
   to the end and keeps the picker open for multi-add; already-added
   exercises are shown disabled as `Added` rather than hidden, so the
   developer can see they are already in. Alternatives: close after each
   pick, or checkboxes with a single `Add` button.
9. **Decision: no filter on the workout list.** The developer will have
   a handful of workouts, not hundreds. The exercise library keeps its
   filter, and so does the picker.
10. **List summary.** Proposed: `<n> exercises · <names in order>`, with
    long lines wrapping and no planned sets (Open question 1).
    Alternative: count only, or the first three names plus `+ <n> more`.
11. **No Dexie schema change.** Assumption: sorting in memory is enough at
    personal scale, so `workouts` keeps its `version(1)` declaration
    (`"id"` only). Finding the in-progress session for a workout filters
    `workout_sessions` in memory too. If Artificer wants an index (for
    example on `workoutId`), it is a `version(2)` with an upgrade test
    (architecture 4.2), raised at its own Checkpoint, not added silently.
12. **No links from the blocked-exercise-delete message to the blocking
    workouts.** It would be convenient, but that message belongs to
    `exercise-management`; it can be added later as a small change there.
13. **Start button placement is not decided here.** Architecture section 3
    puts "start a workout" on Home. `workout-session` decides whether a
    `Start` action also appears on the workout list or edit screen, and
    may add it to the screens this feature creates.
14. **Quest Brief coverage.** This feature fully covers Quest Brief
    criterion 2, step 2 (create, edit and delete a workout made of
    exercises, offline), criterion 10's validation requirement for
    workout input, and criterion 3 for workouts. It provides the workout
    used by criterion 2, step 3, which `workout-session` exercises.
