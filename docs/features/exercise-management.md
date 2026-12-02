# Feature Brief: exercise-management

Written by Herald (Feature Brief Mode) during
`/quest-forge exercise-management`. Backlog entry:
`docs/feature-backlog.md`, **exercise-management**. Awaiting Herald's
Checkpoint.

## Title
Exercise management: create, edit, delete and list exercises, with their
global defaults and input validation.

## Context
The Quest Brief's "Plan" capability starts with a personal library of
exercises, each load-based (kg + reps per set) or duration-based (time per
set), carrying one global set of defaults that pre-fill every session
(Quest Brief, Scope; acceptance criterion 2, step 1). This feature builds
that library and the `exercises` data contract that `workout-management`,
`workout-session`, `workout-history` and `data-export-import` all build on.
It runs inside the existing app shell from `pwa-offline-shell` (`AppShell`,
database-open guard, Home navigation).

## Scope
Structural decisions come from `docs/architecture.md` sections 2.1, 3 and
4.3 and are not repeated here.

1. **Exercise record and schema (the contract other features rely on).**
   - One Zod schema in `/lib/domain` is the single source of truth for a
     valid exercise. The TypeScript type is inferred from it. The fields
     are those of architecture 4.3:
     `id`, `name`, `measurement` (discriminated union on `kind`:
     `{ kind: "load", defaultLoadKg, defaultReps }` or
     `{ kind: "duration", defaultDurationSec }`), `defaultRestSec`,
     `createdAt`, `updatedAt`.
   - The value ranges in scope item 5 are part of that schema, not only of
     the form. `workout-session`'s default write-back and
     `data-export-import`'s import validation must produce or accept only
     values this schema accepts. That is why they live in the schema.
   - The `exercises` table in `lib/db/storvaDatabase.ts` is typed with
     this record instead of the bare `StoredRecord`. No Dexie version
     change is expected; the list is sorted and filtered in memory (see
     Open question 9).
   - Repository functions in `/lib/db`: list all, get by id, create,
     update, delete, and "find what blocks deleting this exercise" (scope
     item 7). All writes go through the existing timestamp hooks.
2. **Routes** (static, per architecture 2.1):
   - `/exercises` — the list;
   - `/exercises/new` — the create form;
   - `/exercises/edit?id=<id>` — the edit form, which also holds Delete.

   Each screen has a `Home` link at the top, matching `/settings`. The
   create and edit screens also have a `Back to exercises` link.
3. **Exercise list (`/exercises`).**
   - Heading `Exercises` and a `New exercise` link-button to
     `/exercises/new`.
   - One row per exercise, sorted by name A-Z, case-insensitive. Each row
     is a link to that exercise's edit screen and shows:
     - the name;
     - a summary of its defaults:
       - load-based: `<load> kg x <reps> reps · rest <rest>s`, for example
         `12.5 kg x 10 reps · rest 90s`, with `1 rep` (singular) when
         reps is 1, for example `20 kg x 1 rep · rest 180s`;
       - duration-based: `<duration> · rest <rest>s`, for example
         `30:00 · rest 60s`.
   - A `Filter exercises` text field above the list. It narrows the rows
     to names containing the typed text, ignoring case, accents and
     leading/trailing spaces. It is not persisted.
   - **Empty states**:
     - no exercises at all: `No exercises yet.` plus the `New exercise`
       link-button;
     - a filter with no matches: `No exercises match "<text>".`
   - The list updates live (Dexie live query) when an exercise is created,
     edited or deleted, including from another storva window.
4. **Create and edit form.** One form component used by both screens.
   - **Name** — text field.
   - **Measurement** — a radio group with `Load (kg and reps)` and
     `Duration (time)`. On create, `Load (kg and reps)` is pre-selected.
     On edit, the kind is shown as read-only text, not as a control (Open
     question 2).
   - **Load-based fields**: `Default load (kg)` and `Default reps`.
   - **Duration-based fields**: `Default duration`, entered as two
     numeric fields, `Minutes` and `Seconds`.
   - **Rest field (both kinds)**: a single whole-number field,
     `Rest (seconds)`.
   - Only the fields of the selected kind are shown. Switching the kind on
     the create form keeps whatever was typed in the other kind's fields
     for the rest of that visit, but only the selected kind's values are
     validated and saved.
   - **Pre-filled values on create**: rest 90 (seconds), reps 10. Load, duration
     and name start empty.
   - All numeric fields open the phone's numeric keyboard
     (`inputMode="decimal"` for load, `inputMode="numeric"` for the
     others).
   - `Save` validates the form (scope item 5). If it is valid, it writes
     the record and returns to `/exercises`. If it is not valid, nothing is
     written (scope item 6).
   - Edit opens with the stored values. Saving with no changes is allowed
     and just returns to the list.
5. **Validation rules** (in the Zod schema, scope item 1):

   | Field | Rule |
   |---|---|
   | Name | Required. Leading and trailing whitespace is trimmed, and runs of internal whitespace collapse to one space, before checking and saving. 1 to 60 characters after that. Unique among exercises, compared case-insensitively after the same normalisation. |
   | Default load (kg) | Required for load-based. A number from 0 to 500 inclusive, in steps of 0.25 kg. Either `.` or `,` is accepted as the decimal separator. 0 is allowed (bodyweight exercises, Open question 7). |
   | Default reps | Required for load-based. A whole number from 1 to 100. |
   | Default duration | Required for duration-based. Minutes a whole number 0 to 240, seconds a whole number 0 to 59, total from 1 second to 4 hours (14,400 s). Stored as integer seconds (`defaultDurationSec`). |
   | Rest (seconds) | Required for both kinds. A single field: a whole number of seconds from 0 to 1,800 (30 minutes). Stored as is in `defaultRestSec`. |

   For the duration fields only: an empty `Seconds` field next to a
   filled `Minutes` field counts as 0, and the other way round. Both empty
   is "missing".
6. **Visible validation errors** (Security Guild's input-validation rule;
   Quest Brief criterion 10).
   - Each invalid field shows its message directly below it, linked with
     `aria-describedby`, and is marked `aria-invalid="true"`.
   - After a failed `Save`, focus moves to the first invalid field.
   - Messages (exact text):
     - Name: `Enter a name.` / `Name must be 60 characters or fewer.` /
       `An exercise with this name already exists.`
     - Load: `Enter a load in kg.` / `Load must be a number.` /
       `Load must be between 0 and 500 kg.` /
       `Load must be in steps of 0.25 kg.`
     - Reps: `Enter the number of reps.` /
       `Reps must be a whole number from 1 to 100.`
     - Duration: `Enter a duration.` /
       `Minutes and seconds must be whole numbers.` /
       `Seconds must be from 0 to 59.` /
       `Duration must be between 0:01 and 4:00:00.`
     - Rest: `Enter a rest time in seconds.` /
       `Rest must be a whole number of seconds.` /
       `Rest must be between 0 and 1800 seconds.`
7. **Delete.** A `Delete exercise` button on the edit screen.
   - **Blocked while referenced.** If the exercise is used by any workout
     (any `workouts` record whose `items` contain its `id`) or by an
     in-progress session (a `workout_sessions` record with
     `status: "in-progress"` whose `exerciseIds` contain its `id`),
     nothing is deleted. A message explains why and names what blocks it:
     - `This exercise is used by these workouts: <names>. Remove it from
       them first.`
     - `This exercise is part of the workout in progress. Finish or
       discard that workout first.`

     Both lines are shown when both apply. Workout names are sorted A-Z.
   - **Otherwise, confirm then delete.** A confirmation dialog reads
     `Delete "<name>"? This can't be undone. Past workouts in your history
     keep showing it.` with `Delete` and `Cancel`. `Delete` removes the
     record permanently and returns to `/exercises`. `Cancel` closes the
     dialog and changes nothing.
   - **Finished sessions never block deletion.** History keeps its own
     snapshot of the name and kind (architecture 4.3), and its
     `exerciseId` is allowed to dangle.
   - The reference check and the delete run in one Dexie transaction over
     `exercises`, `workouts` and `workout_sessions`, so a workout or
     session added in another window between the check and the delete
     cannot be missed.
8. **Unknown or missing id.** `/exercises/edit` with no `id`, or with an id
   that does not exist (for example after it was deleted in another
   window), shows `Exercise not found.` and a `Back to exercises` link. It
   writes nothing.
9. **Navigation entry from Home.** Home's `Main` navigation gets an
   `Exercises` link to `/exercises`, placed before `Settings`.
10. **Display formatting** (pure `/lib/domain` functions, shared with
    later features):
    - Load: up to two decimals, trailing zeros dropped, `.` as the decimal
      separator, followed by ` kg` (`10 kg`, `12.5 kg`, `1.25 kg`).
    - Exercise durations: `m:ss` under an hour (`0:45`, `1:30`,
      `30:00`), `h:mm:ss` from an hour up (`1:05:00`).
    - Rest: whole seconds as `rest <n>s` (`rest 0s`, `rest 90s`,
      `rest 1800s`), never converted to minutes.
    - Reps: `1 rep` when reps is 1, `<n> reps` otherwise.
11. **Pure logic in `/lib`, thin hooks in `/hooks`** (architecture 3). This
    covers name normalisation, form parsing (including the `,` separator
    and minutes/seconds), validation, sorting, filtering and the
    formatting above.

## Out of scope
Boundaries with other backlog features (Herald's minimum-scope calls, to
confirm at the Checkpoint):
- **`workout-management`** owns the `workouts` schema and screens, adding
  and removing exercises in a workout, the exercise picker, and the
  "remove it from them first" action itself. This feature only *reads*
  `workouts` records' `name` and `items[].exerciseId` (architecture 4.3)
  to block a delete. Until `workout-management` exists, no workouts exist,
  so the check never blocks on the device.
- **`workout-session`** owns `computeUpdatedDefaults` and writing the new
  defaults back when a workout is finished, per-set editing, the session
  schema, and the "discard an in-progress workout" flow the delete message
  points to. This feature supplies the exercise schema and ranges that
  write-back must respect (scope item 1). It reads only `status` and
  `exerciseIds` from `workout_sessions`.
- **`workout-history`** owns showing past sessions, including names and
  kinds from snapshots of exercises that were later renamed or deleted,
  and any per-exercise history view ("last time I did this").
- **`data-export-import`** owns exporting and importing exercises. It
  reuses this feature's schema to validate imported exercises; this
  feature adds nothing to export or import.
- **`rest-timer`** owns what a rest time of 0 seconds does in a session. This
  feature only stores it.

Minimum-scope calls for this iteration (Herald's own):
- Soft-delete, archive, or undo after delete.
- Changing an exercise's kind after it is created (Open question 2).
- Measurement kinds beyond the two in v1: reps-only, distance, or combined
  load + duration (for example weighted carries). See Open question 7.
- A default number of sets, or different defaults per set (pyramids). The
  set count at session start is a `workout-management` /
  `workout-session` question (architecture section 10).
- Notes, descriptions, images, videos, categories, muscle groups, tags or
  equipment fields.
- A built-in starter library of exercises. The library starts empty.
- Manual ordering, favourites, sorting options, duplicating an exercise,
  bulk delete.
- A "discard unsaved changes?" prompt when leaving a form.
- Showing on the edit screen which workouts use an exercise, other than in
  the blocked-delete message.

Stated by the developer in the Quest Brief:
- Load units other than kilograms.

## Acceptance criteria
"Device" means Chrome on the developer's Android phone, in the installed
app. Criteria marked *(test)* are verified by Sentinel's automated tests
rather than on the device.

**Navigation and list**
1. Home shows an `Exercises` link before `Settings`. Tapping it opens
   `/exercises`. Every exercise screen has a working `Home` link.
2. With no exercises, `/exercises` shows `No exercises yet.` and a
   `New exercise` link-button to `/exercises/new`.
3. With exercises `bench press`, `Squat` and `Running`, the list shows them
   in the order `bench press`, `Running`, `Squat`. Each row shows its
   defaults summary in the format of scope item 3 (for example
   `12.5 kg x 10 reps · rest 90s` and `30:00 · rest 60s`). An exercise
   with 1 default rep shows `1 rep`, not `1 reps`. Tapping a row opens its
   edit screen. *(test for sort and format, including the singular)*
4. Typing `PRESS` into `Filter exercises` leaves only `bench press`.
   Typing `cafe` matches both `Café walk` and `Cafe sprint` (accents
   ignored). Typing `xyz` shows `No exercises match "xyz".` *(test)*

**Create and edit**
5. Creating a load-based exercise named `Bench press` with load `10`, reps
   `10` and rest `90` returns to the list, which then shows
   `Bench press` / `10 kg x 10 reps · rest 90s`. The stored record matches
   the architecture 4.3 shape, with `measurement.kind` `"load"`,
   `defaultLoadKg` 10, `defaultReps` 10, `defaultRestSec` 90, a UUID `id`
   and ISO 8601 `createdAt` / `updatedAt`. *(test for the stored shape)*
6. Creating a duration-based exercise named `Running` with duration 30 min
   0 s and rest `60` stores `measurement.kind` `"duration"`,
   `defaultDurationSec` 1800 and `defaultRestSec` 60, with no load or reps
   field. *(test)*
7. On the create form, `Load (kg and reps)` is pre-selected, the single
   `Rest (seconds)` field shows 90 and reps shows 10. Load, duration and
   name are empty. There are no minutes/seconds fields for rest.
8. Load `12,5` (comma) is accepted and saved as 12.5. *(test)*
9. Editing `Bench press` to name `Bench Press (flat)`, load `12` and rest
   `120` saves those values, keeps the same `id`, `createdAt` and kind, and
   moves `updatedAt` forward. The edit screen shows the kind as text with
   no control to change it. *(test)*
10. Name `  Bench   press  ` is saved as `Bench press`. *(test)*

**Validation (Security Guild input-validation rule)**
11. Each of these submissions saves nothing and shows the listed message
    below the offending field, with `aria-invalid="true"`, and focus moves
    to the first invalid field *(test for every row)*:

    | Input | Message |
    |---|---|
    | Name empty or only spaces | `Enter a name.` |
    | Name of 61 characters | `Name must be 60 characters or fewer.` |
    | Name `BENCH PRESS` when `Bench press` exists | `An exercise with this name already exists.` |
    | Load empty | `Enter a load in kg.` |
    | Load `abc` | `Load must be a number.` |
    | Load `-1` or `500.25` | `Load must be between 0 and 500 kg.` |
    | Load `10.1` | `Load must be in steps of 0.25 kg.` |
    | Reps empty | `Enter the number of reps.` |
    | Reps `0`, `101` or `8.5` | `Reps must be a whole number from 1 to 100.` |
    | Duration both fields empty | `Enter a duration.` |
    | Duration 0 min 0 s, or 240 min 1 s | `Duration must be between 0:01 and 4:00:00.` |
    | Duration seconds `60` | `Seconds must be from 0 to 59.` |
    | Duration minutes `1.5` | `Minutes and seconds must be whole numbers.` |
    | Rest empty | `Enter a rest time in seconds.` |
    | Rest `abc`, `90.5` or `1:30` | `Rest must be a whole number of seconds.` |
    | Rest `-1` or `1801` | `Rest must be between 0 and 1800 seconds.` |

12. Boundary values save successfully: load `0` and `500`, reps `1` and
    `100`, duration 0:01 and 4:00:00, rest `0` and `1800`. *(test)*
13. Renaming an exercise to its own current name with different casing
    (`Bench press` to `Bench Press`) is accepted; it is not a duplicate of
    itself. *(test)*
14. The domain schema rejects the same out-of-range values when called
    directly, not only through the form, so a write-back or an import
    cannot store them. *(test)*

**Delete**
15. Deleting an exercise used by no workout and no in-progress session
    shows the confirmation text of scope item 7. `Cancel` changes nothing.
    `Delete` removes the record and returns to the list, where the row is
    gone.
16. With a seeded `workouts` record named `Push day` whose `items` contain
    the exercise, `Delete exercise` deletes nothing and shows
    `This exercise is used by these workouts: Push day. Remove it from
    them first.` *(test with `fake-indexeddb`; on the device, a record can
    be seeded through DevTools > Application > IndexedDB until
    `workout-management` exists)*
17. With a seeded `workout_sessions` record with `status: "in-progress"`
    whose `exerciseIds` contain the exercise, delete is blocked with the
    in-progress message of scope item 7. With only `finished` sessions
    containing it, delete is allowed, and those session records are
    unchanged afterwards. *(test)*

**Edge states**
18. `/exercises/edit` with no `id`, or an unknown `id`, shows
    `Exercise not found.` and a `Back to exercises` link, and writes
    nothing. *(test)*
19. In airplane mode, after the app has been opened once online,
    `/exercises`, `/exercises/new` and `/exercises/edit?id=<id>` work for a
    cold launch, in-app navigation and a hard reload, with no Console
    errors and no failed requests (`pwa-offline-shell` criterion 2,
    extended to these routes). This covers Quest Brief criterion 2, step 1.
20. Exercises created on the device are still listed with the same values
    after the app is closed and the phone restarted (Quest Brief
    criterion 3, for exercises).

**Quality**
21. All new UI uses `styles/tokens.ts` values and meets the UX/Frontend
    Guild's accessibility baseline: `vitest-axe` assertions in each new
    component's tests, a Lighthouse Accessibility score of at least 90,
    labelled inputs, native `<button>` elements, and touch targets of at
    least `sizing.touchTarget`. The blocked-delete message and validation
    errors are announced (`role="alert"`). The confirmation dialog is a new
    interactive pattern: it traps focus, closes on `Cancel` and Escape,
    returns focus to `Delete exercise`, and gets one screen-reader and
    keyboard spot check logged in `docs/accessibility.md`.
22. All UI text is in English, per the Code Style Guild's "Language" rule.
    The logic in scope item 11 lives in `/lib` and meets the Testing/QA
    Guild's `/lib` coverage and edge-case rules.

## Edge cases
- **Decimal comma.** The phone's keyboard or locale may type `12,5`. It is
  accepted as 12.5. A value with both separators or more than one
  separator (`1,2.5`, `1.2.5`) is `Load must be a number.`
- **Floating-point steps.** Multiples of 0.25 are exact in binary, so the
  step check must not falsely reject `12.25` or `0.75`. `10.1` must be
  rejected (criterion 11).
- **Rest typed as minutes.** `1:30`, `1.5` or `90s` in `Rest (seconds)`
  is not converted; it is rejected with
  `Rest must be a whole number of seconds.` The field opens the numeric
  keyboard, so this mostly happens by pasting.
- **Leading zeros and signs.** `010` reps is 10, and `090` rest is 90. `+5` and `-0` load are
  parsed as numbers and checked against the range (`-0` is 0, and is
  stored as 0).
- **Very long input.** A pasted 10,000-character name is rejected with the
  length message and does not freeze the form.
- **Names that differ only by accents** (`Cafe walk` and `Café walk`) are distinct
  names for uniqueness, even though the filter matches both. Only case and
  whitespace are folded for uniqueness.
- **Unicode and markup in names** (`<b>Squat</b>`, emoji) are stored as
  typed and shown as plain text (architecture section 6; no
  `dangerouslySetInnerHTML`).
- **Editing during a workout in progress.** Editing an exercise that the
  in-progress session uses is allowed. The session keeps its own copied
  values and name snapshot. When that workout is finished, write-back
  compares with the edited (current) defaults: load, reps and duration
  follow `workout-session`'s up-only rule, rest takes the value used, and
  the edited name is kept. *(Amended during `/quest-forge workout-session`,
  at Sentinel's Checkpoint, by the developer's decision. It previously said
  write-back overwrites the edited defaults.)*
- **Two storva windows.** An exercise deleted in one window disappears from
  the other window's list. If the other window has its edit form open,
  `Save` there writes nothing and shows `Exercise not found.` A duplicate
  name created in two windows at once is still caught, because the
  uniqueness check and the write run in one transaction.
- **Double tap on `Save` or `Delete`.** Creates only one record, or
  attempts one delete; the button is disabled while the write runs.
- **Database blocked or still opening.** The exercise screens never render
  before the shell's database guard reports the database open
  (`pwa-offline-shell` scope item 7), so they cannot read or write in a
  blocked state.
- **Write failure** (for example storage quota exceeded). The form stays
  filled and shows `Couldn't save the exercise. Try again.`, and nothing is
  half-written. A failed delete shows `Couldn't delete the exercise. Try
  again.`
- **Large library.** With 300 exercises the list and filter still respond
  with no visible delay on the device; the filter runs in memory.
- **Dangling references stay valid.** A finished session that references
  a deleted exercise's `id` is not an error anywhere in this feature.

## Open questions / assumptions
Product calls the architecture left open. Herald proposed each default
below; please confirm or change them at this Checkpoint.

1. **Delete behaviour when the exercise is used
   (architecture `[REVISIT: exercise-management]`).** Proposed: **block**
   the delete while any workout or the in-progress session uses the
   exercise, and name the workouts. History (finished sessions) never
   blocks it, because it keeps snapshots. Delete is otherwise a permanent
   hard delete after a confirmation. Alternatives:
   - remove the exercise from every workout automatically, after a
     confirmation listing them (this needs a rule for a workout left
     empty);
   - soft-delete (an `archivedAt` field, hidden from the list and the
     picker, restorable).

   Blocking is the simplest, never changes a workout silently, and can
   later be relaxed to either alternative without a data migration.
2. **The kind cannot be changed after creation.** Proposed: load-based
   versus duration-based is fixed at creation and shown read-only on edit.
   To change it, the developer deletes the exercise and creates a new one.
   Reason: changing the kind would invalidate the defaults, and an
   in-progress session's sets would no longer match the exercise.
   Alternative: allow it only while no session (in progress or finished)
   references the exercise, clearing the old defaults.
3. **Validation ranges.** Proposed: load 0 to 500 kg in 0.25 kg steps;
   reps 1 to 100; duration 1 second to 4 hours; rest 0 to 1800 whole seconds; name
   1 to 60 characters. Because these live in the domain schema, they also
   bind `workout-session`'s per-set inputs and write-back, and
   `data-export-import`'s import validation.
4. **Unique names.** Proposed: names must be unique, ignoring case and
   extra whitespace, so the workout picker and history never show two
   identical names. Accents are not folded for uniqueness.
5. **List ordering and search.** Proposed: A-Z by name, case-insensitive;
   a filter box matching by substring, ignoring case and accents. No other
   sort options and no manual ordering.
6. **Units and formats.** Proposed: load shown as `12.5 kg` (`.` decimal,
   up to two decimals); input accepts `.` or `,`. Exercise durations are
   shown as `m:ss`, or `h:mm:ss` from one hour up, and entered as separate
   minutes and seconds fields. **Rest is seconds only (decided by the
   developer at Artificer's Checkpoint):** entered in one whole-number
   `Rest (seconds)` field and shown as `rest 90s`, never as minutes. The
   summary separator is a plain `x` (`10 kg x 10 reps`), and reps use the
   singular `1 rep` when the value is 1.
7. **Bodyweight and combined exercises (architecture
   `[REVISIT: exercise-management]`).** Proposed: no new kind in v1. A
   bodyweight exercise (for example pull-ups) is a load-based exercise
   with 0 kg, which is why 0 is allowed. A combined load + duration
   exercise (for example a weighted carry) is not supported; it would need
   a third `measurement` variant and a migration later. **Assumption:**
   the developer has no such exercise in their current routine.
8. **Pre-filled values on create.** Rest 90 (seconds, confirmed by the
   developer at Artificer's Checkpoint) and reps 10 are pre-filled; load, duration and name start empty so they are always
   entered on purpose.
9. **No Dexie schema change.** **Assumption:** sorting and filtering in
   memory is enough at personal scale, so `exercises` keeps its
   `version(1)` declaration (`"id"` only). If Artificer wants a `name`
   index, it is a `version(2)` with an upgrade test (architecture 4.2) and
   should be raised at its own Checkpoint, not added silently.
10. **Rest of 0 seconds is valid.** **Assumption:** some exercises (for
    example in a superset) need no rest. What the rest timer does with 0 is a
    `rest-timer` call.
11. **No unsaved-changes prompt.** Leaving a form discards what was typed.
    This is a minimum-scope call and can be added later.
12. **Quest Brief coverage.** This feature fully covers Quest Brief
    criterion 2, step 1 (create, edit and delete one load-based and one
    duration-based exercise, offline), and criterion 10's validation
    requirement for exercise input. It covers criterion 3 for exercises
    only.
