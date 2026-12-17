# Feature Brief: workout-archive

> Status: approved at Herald Checkpoint (2026-12-16); open questions 1-10: Brief defaults;
> amended 2026-12-16 at the Artificer Checkpoint (open question 11).

Written by Herald (Feature Brief Mode) during `/quest-forge workout-archive`. Backlog entry:
`docs/feature-backlog.md`, **workout-archive**. It is one of the six experience features
requested on 2026-12-14. The developer gave no description beyond the backlog entry, so every
product call below is a Herald default listed under "Open questions / assumptions". It builds on
`workout-management` (the `workouts` record, `/workouts`, the edit screen), `workout-session`
(Home's `Start a workout` list), `home-workout-exercise-count` and `workouts-exercise-badges`
(the row content of both lists).

## Title
Workout archive: archive a workout so it leaves Home's `Start a workout` list, and unarchive it
to bring it back, without deleting it or its history.

## Context
The Quest Brief's "Plan" goal is a personal library of workouts, and its "Train" goal starts
each session from Home's `Start a workout` list. Over time a user replaces old programmes with
new ones; today the only way to get an old workout out of the Start list is `Delete workout`,
which is permanent. Archiving hides it from the Start list but keeps it, so it can come back.

**What exists today:**
- `workouts` records are `{ id, name, items, createdAt, updatedAt }` (`lib/domain/workout.ts`,
  ADR 0010). The Dexie store is `workouts: "id"` in `version(1)`, with no other index.
  `listWorkouts` reads every record and sorts A-Z in memory; `useWorkoutList` wraps it and is
  used by `StartWorkoutSection` (Home), `WorkoutList` (`/workouts`), and by `NewWorkoutScreen`
  and `EditWorkoutScreen` for the name-uniqueness check.
- `updateWorkout` writes only `name` and `items` (`db.workouts.update`), so any other stored
  field survives a save. The `updating` hook sets `updatedAt` on every write.
- `startWorkoutSession` copies the workout into the session (`workoutId`, `workoutName`
  snapshot) and never reads the workout again. History shows only snapshots and never links to
  a workout.
- While a session is in progress, Home shows `Workout in progress` in place of `Start a
  workout`. `Delete workout` is blocked while the workout's session is in progress.
- `data-export-import` is `planned`: the export format (ADR 0008, `schemaVersion` 1) is not
  built yet, so no backup file exists that this feature must migrate.

**Modules this likely touches** (`docs/codemap.md`): `lib/domain/workout.ts` (schema field and
an `isWorkoutArchived` helper), one new `lib/db/setWorkoutArchived.ts`, a new
`components/useArchiveWorkout.tsx`, `components/EditWorkoutScreen.tsx`,
`components/StartWorkoutSection.tsx`, `components/WorkoutList.tsx`,
`components/DeleteWorkoutSection.tsx`, `components/Icon.tsx`, `styles/controls.ts`, their tests
(including `components/Icon.test.tsx`), and `docs/codemap.md`.

## Scope
1. **Data contract (owned by this feature).**
   - `workoutSchema` gains one optional field, `archivedAt`: an ISO 8601 UTC datetime ending in
     `Z` (the same rule as every stored timestamp, `workout-history`). Absent means active;
     present means archived. It is never `null` or an empty string: unarchiving removes the
     field. `workoutInputSchema` (what the form and `updateWorkout` take) does not gain it.
   - `isWorkoutArchived(workout)` in `lib/domain/workout.ts` returns `true` exactly when
     `archivedAt` is present. Checking a malformed stored value is `unreadable-workout-records`'
     job; this feature does not parse records on read.
   - **No Dexie version change.** Lists filter in memory, as they already sort in memory
     (`workout-management` Open question 11). Existing records have no `archivedAt` and so are
     active without any upgrade.
   - `data-export-import` is bound by this field: it exports `archivedAt` when present and its
     import validation accepts it under the rules above (offset timestamps converted to `Z` or
     the file rejected, as its backlog entry already says).
2. **Archive and unarchive (`lib/db/setWorkoutArchived.ts`).** One function,
   `setWorkoutArchived(db, id, archived, now)`, in one transaction on `workouts`:
   - unknown `id`: writes nothing, returns `not-found`;
   - already in the requested state: writes nothing (so `updatedAt` stays), returns
     `unchanged`;
   - otherwise sets `archivedAt` to `now` (archive) or removes it (unarchive), returns
     `archived` / `unarchived`. `updatedAt` moves through the existing hook. `name`, `items`,
     `id` and `createdAt` never change.
   - It never reads or writes `workout_sessions` and is never blocked by a session.
3. **Edit screen (`/workouts/edit?id=`).** The archive action (`useArchiveWorkout`;
   amended 2026-12-16, Open question 11):
   - Placement: below the form, one action row holds `Archive workout` / `Unarchive workout`
     first and `Delete workout` second, side by side; the row wraps (Delete moves to the next
     line) when both don't fit, e.g. at a 320px viewport. No separate section between the form
     and Delete. Delete's behaviour, messages and confirmation dialog are unchanged.
   - Look: icon plus visible label. Icon `archive` (lucide `Archive`) while active, `unarchive`
     (lucide `ArchiveRestore`) while archived, both new names in `components/Icon.tsx`,
     decorative (`aria-hidden`); the accessible name is the label alone. Style: a new
     `archiveButtonStyle` in `styles/controls.ts`, an outline button built on `buttonBase`
     (48px touch target): 1px `colors.accentWorkouts` border, transparent background,
     `colors.accentWorkouts` text and icon (about 9.8:1 on `colors.background`).
   - active workout: the button reads `Archive workout`. No hint text under it.
   - archived workout: directly above the action row, a `role="status"` note
     `This workout is archived. It doesn't appear in Home's Start list.`; the button reads
     `Unarchive workout`.
   - No confirmation dialog: the action is undone with one tap. The screen stays open and
     updates live; focus stays on the archive button, which now carries the other label.
   - Failure: `Couldn't archive the workout. Try again.` / `Couldn't unarchive the workout.
     Try again.` as a `role="alert"` directly above the action row (below the note, if shown),
     logged with `logEvent` (error name only). `not-found` shows the existing
     `Workout not found.` state. Delete's own alerts also show above the row.
   - Saving the form on an archived workout keeps it archived; `Delete workout` works on an
     archived workout exactly as on an active one.
4. **Home's `Start a workout` list.** Lists only active workouts, A-Z, rows unchanged. With no
   workouts at all it still shows `No workouts yet.` and `New workout`. With at least one
   workout and all archived, it shows `All your workouts are archived.` and a link `Workouts`
   to `/workouts` (in place of `New workout`).
5. **`/workouts`.** The existing list shows only active workouts, rows unchanged. Below it, when
   at least one workout is archived, an `h2` `Archived` heads a second list of archived
   workouts, A-Z, with the same row content and the same link to the edit screen. With no
   archived workout the heading is absent. With workouts but none active, the top list shows
   `All your workouts are archived.` With no workouts at all, `No workouts yet.` as today.
6. **Unchanged on purpose.** Name uniqueness still compares against every workout, archived
   ones included (`useWorkoutList` keeps returning all of them). Archived workouts still block
   deleting an exercise they use, as today. A session in progress, `/session`, history and the
   saved summary are untouched, as all work from snapshots.

## Out of scope
- **`unreadable-workout-records`** owns workout records that fail the schema, including a
  malformed `archivedAt`: where they appear and their Delete action. Until it ships, such a
  record is listed as archived (field present), as Scope item 1 says.
- **`data-export-import`** owns the export file and import; this Brief only fixes the contract
  it must keep (Scope item 1).
- **`progress-dashboard`** decides whether archived workouts' sessions count; history keeps them.
- Archiving from a list row (swipe, row button or menu), bulk archive, auto-archive by age.
- Showing archived workouts on Home at all (no collapsed "Archived" group there).
- Archiving exercises, or archiving history entries.
- Refusing `Start` for an archived workout (see Edge cases, "Archived in another window").
- A filter or search on `/workouts` (`workout-management` Open question 9 stands).
- A Dexie index on `archivedAt`.

## Acceptance criteria
Fixture: exercises `Bench press` and `Running`; workouts `Push day` (both exercises) and
`Leg day` (`Running`), both active; injected clock `2026-12-16T10:00:00.000Z`; real database.

1. **Storage.** `setWorkoutArchived(db, pushId, true, now)` returns `archived` and the stored
   `Push day` then has `archivedAt: "2026-12-16T10:00:00.000Z"`, a new `updatedAt`, and the
   same `id`, `name`, `items` and `createdAt`. Calling it again returns `unchanged` and leaves
   `updatedAt` as it was. `setWorkoutArchived(db, pushId, false, later)` returns `unarchived`
   and the stored record has no `archivedAt` key (`"archivedAt" in record` is `false`). An
   unknown id returns `not-found` and writes nothing. `workoutSchema` accepts a record with
   `archivedAt` `2026-12-16T10:00:00.000Z` and one without it, and refuses `archivedAt` `null`,
   `""` and `2026-12-16T10:00:00+01:00`. A record written before this feature (no field) is
   active: `isWorkoutArchived` returns `false`. *(unit tests)*
2. **Edit screen.** On `/workouts/edit?id=<pushId>`, tapping `Archive workout` (no dialog)
   archives it; the screen stays, shows the status note of Scope item 3, and focus is on the
   button now named `Unarchive workout`. Tapping it unarchives, the note disappears and the
   button reads `Archive workout` again. Changing `Push day`'s name and tapping `Save` while it
   is archived stores the new name and keeps `archivedAt`. With a forced write failure the
   exact alert of Scope item 3 shows and the record is unchanged. *(component tests)*
   **Look and placement (2026-12-16).** The button's accessible name is exactly
   `Archive workout` / `Unarchive workout`; it contains an `aria-hidden` icon, `archive` while
   active and `unarchive` while archived, and uses `archiveButtonStyle`. It and
   `Delete workout` share one parent row whose style has `flexWrap: "wrap"`, Archive first in
   DOM order. The text `Archived workouts don't appear in Home's Start list.` appears in
   neither state. The status note and the failure alert both come after the form and before
   the row in DOM order. `Delete workout` still opens its confirmation dialog.
   *(component tests)*
3. **Home.** With `Push day` archived, `Start a workout` lists only `Leg day`; no element named
   `Start, Push day` exists. Unarchiving it in another window (direct write) brings the row back
   with no reload. With both archived, Home shows `All your workouts are archived.` and a
   `Workouts` link to `/workouts`, and no `Start` button. With no workouts, `No workouts yet.`
   and `New workout` as before. This narrows `workout-session` criterion 1 ("every workout")
   to every active workout; no existing assertion changes, since no existing fixture archives
   a workout (`components/StartWorkoutSection.test.tsx` lines 48-74 and 228 keep passing as
   they are). *(component tests)*
4. **`/workouts`.** With `Push day` archived, the top list holds only `Leg day`, an `h2`
   `Archived` follows, and its list holds only `Push day`, whose link opens its edit screen.
   With none archived there is no `Archived` heading (existing `WorkoutList.test.tsx`
   assertions unchanged). With both archived the top list reads `All your workouts are
   archived.` and both appear under `Archived`. *(component tests)*
5. **In-progress session.** Start `Push day`, then archive it from its edit screen: the archive
   succeeds with no message about the session, `/session` still shows `Push day` with its sets,
   finishing it stores a history entry with `workoutName` `Push day`, and `/history` shows it.
   After finishing, Home's `Start a workout` lists only `Leg day`. *(integration test)*
6. **Unchanged rules.** With `Push day` archived: creating a new workout named `push day` is
   refused with `A workout with this name already exists.`; deleting `Bench press` is blocked
   and the message names `Push day`; `Delete workout` on archived `Push day` deletes it after
   confirmation. All new UI uses `styles/tokens.ts` / `styles/controls.ts`, both buttons are at
   least `sizing.touchTarget` tall, and the new screen states pass the existing axe check.
   *(component tests)*
7. **Icon names (2026-12-16).** `components/Icon.tsx` accepts `archive` and `unarchive`, each
   rendered `aria-hidden`. This criterion is what justifies extending the existing name table
   in `components/Icon.test.tsx` from 18 to 20 entries (adding `archive` and `unarchive`); no
   other existing row of that table changes. `archiveButtonStyle`'s text colour on
   `colors.background` measures at least 4.5:1 (about 9.8:1) and its border at least 3:1.
   *(unit tests)*

## Edge cases
- **Archived in another window while Home shows its row.** The live query removes the row. A
  `Start` tap that lands before the update still starts the session: archive is a list filter,
  not a lock, and `startWorkoutSession` is unchanged.
- **Archived in another window while its edit screen is open.** The note and button label
  update live. A tap on the stale label gets `unchanged` and shows nothing.
- **Deleted in another window, then Archive tapped.** `not-found`: `Workout not found.`
- **Double tap on the button.** A ref guard (as in `DeleteWorkoutSection`) makes it one write.
- **Malformed `archivedAt` already stored** (only possible by direct database writes or a
  future import bug). Treated as archived; unarchive removes it. Its validation belongs to
  `unreadable-workout-records`.
- **Unarchive restoring a name clash.** Cannot happen: names stay unique across archived and
  active workouts. Two same-named workouts left by an import keep `workout-management`'s rule.
- **All 100 workouts archived** (the `workout-management` large-data case). `/workouts` shows
  the empty-active message and 100 rows under `Archived`; no visible delay beyond today's.
- **Database blocked or still opening.** Unchanged: the section renders only once the workout
  is loaded, like the form.
- **Narrow screen (320px) or large text.** The action row wraps: `Delete workout` moves below
  the archive button; neither label is truncated and nothing scrolls sideways.
- **Archive alert and a Delete alert at once** (e.g. archive failed, then Delete blocked by a
  session). Both show above the row, each in its own `role="alert"` box; neither clears the
  other.

## Open questions / assumptions
No Guild covers these product calls ("no Guild coverage — used judgment"); each is a Herald
default for the developer to confirm or override at the Checkpoint.
1. **`archivedAt` timestamp, not a boolean.** It records when, costs nothing, and absent-field
   means active, so no upgrade is needed. Alternative: `archived: boolean`.
2. **Archive and Unarchive live on the edit screen only.** Keeps rows unchanged and the action
   next to Delete. Alternative: a row action on `/workouts` (larger change to row layout).
3. **No confirmation dialog.** Reversible in one tap. Alternative: confirm like Delete.
4. **Archiving is allowed while the workout's session is in progress.** The session never reads
   the workout again, so nothing breaks. Alternative: block it like Delete, for consistency.
5. **Archived workouts on `/workouts` appear in a separate `Archived` section below the active
   list,** always expanded. Alternative: hide them behind a `Show archived` toggle or a
   separate route (a new route would push this past one Artificer pass).
6. **Home shows nothing of archived workouts**, only the all-archived message with a
   `Workouts` link. Alternative: a collapsed `Archived` group on Home.
7. **Names stay unique across archived and active workouts.** Creating `Push day` while an
   archived `Push day` exists is refused with the existing message, which doesn't mention the
   archive. Alternative: a specific message (`An archived workout has this name.`), or allowing
   the duplicate and refusing the unarchive instead.
8. **Archived workouts still block deleting an exercise they use.** They can be unarchived and
   started, so they are live records under the deletion-policy rule.
9. **Wording** of the note, empty messages and failure alerts in Scope items 3-5.
10. **Feasibility note:** `StartWorkoutSection.tsx` is already about 200 lines; the
    all-archived branch may need a small extracted component to stay within its size baseline.
11. **2026-12-16, developer decisions at the Artificer Checkpoint.** (a) The archive button is
    an outline button with icon and visible label (`archive` / `unarchive` icons,
    `archiveButtonStyle`), replacing the plain secondary button. (b) It sits beside
    `Delete workout` in one wrapping row instead of in its own section. (c) The hint
    `Archived workouts don't appear in Home's Start list.` is removed. Herald defaults within
    these decisions ("no Guild coverage — used judgment"): Archive comes first and Delete last,
    so the destructive action sits at the row's end and is the one that wraps; the archived
    note moves from above the form to directly above the row, as the developer asked for it
    near the row (alternative: keep it above the form, next to the in-progress note, where it
    is seen without scrolling); the archive failure alert and Delete's alerts sit above the
    row, below the note.
