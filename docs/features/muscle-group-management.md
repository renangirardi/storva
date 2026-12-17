# Feature Brief: muscle-group-management

> Status: draft, awaiting Herald's Checkpoint.

Written by Herald (Feature Brief Mode) during `/quest-forge muscle-group-management`. Backlog
entry: `docs/feature-backlog.md`, **muscle-group-management**. It is one of the six experience
features requested on 2026-12-14. The developer gave no description beyond the backlog entry,
so every product call below is a Herald default listed under "Open questions / assumptions".
`exercise-muscle-groups` (needs this feature) and `progress-dashboard` (needs both) build on it.

## Title
Muscle group management: add, rename, delete and list muscle groups in `/settings`, the list
exercises will later pick their muscle groups from.

## Context
The Quest Brief's "Plan" goal is a personal exercise library, and its "Review" goal shows what
was done. The developer wants to see progress per muscle group (`progress-dashboard`), which
first needs a user-maintained list of muscle groups that exercises can be linked to
(`exercise-muscle-groups`). This feature builds only that list and its storage.

**What exists today:**
- The Dexie database has one version, `version(1)`, with stores `exercises`, `workouts`,
  `workout_sessions` and `meta` (`lib/db/storvaDatabase.ts`). Timestamps come from the
  `creating`/`updating` hooks. Older code that meets a newer database shows the blocking
  "newer version" screen (architecture 4.2, ADR 0004).
- `/settings` (`app/settings/page.tsx`) shows `ScreenNav` (Home), the `Settings` title and one
  section, `Storage and offline` (`components/StorageStatusSection.tsx`).
- Shared name rules: `createNameSchema` (normalise, required, max length in code points),
  `normalizeName`, `nameKey` and `isNameTaken` in `lib/domain/`. `ConfirmDialog`, `TextField`
  and `FieldError` in `components/`.

**Modules this likely touches** (`docs/codemap.md`): a new `lib/domain/muscleGroup.ts`;
`lib/db/storvaDatabase.ts` (version 2) and new `lib/db` repository functions (list, create,
rename, delete); a new `hooks/useMuscleGroupList.ts`; a new `components/MuscleGroupsSection.tsx`
(plus a row component if needed for size); `app/settings/page.tsx`; their tests, including
`lib/db/storvaDatabase.test.ts`; `docs/codemap.md`; `docs/architecture.md` 4.3 (Open question 9).

## Scope
1. **Muscle group record and schema (owned by this feature; the contract later features use).**
   - One Zod schema, `muscleGroupSchema`, in `lib/domain/muscleGroup.ts`; the TypeScript type
     is inferred from it. Fields: `id` (UUID string, `crypto.randomUUID()`), `name`,
     `createdAt`, `updatedAt` (ISO 8601 UTC ending in `Z`, set by the hooks). No other field.
   - `name` uses `createNameSchema`: normalised (trimmed, internal whitespace runs collapsed),
     then 1 to 40 characters counted in code points. Unique among muscle groups by `nameKey`
     (case and whitespace folded, accents not), as for exercises and workouts.
   - These rules are part of the domain schema, not only of the form. `data-export-import`
     must export `muscle_groups` and validate imported groups with this schema;
     `exercise-muscle-groups` and `progress-dashboard` only read groups, and refer to a group
     by its `id`, never by its name (names can change).
2. **Storage (`lib/db`).**
   - `lib/db/storvaDatabase.ts` adds `version(2)` declaring a new store `muscle_groups: "id"`,
     with the four existing stores unchanged. No `.upgrade()` data step: the new store starts
     empty. The `version(1)` block is not edited (ADR 0001). The table is typed with the
     inferred record and gets the existing timestamp hooks.
   - Repository functions: list all (sorted A-Z, case-insensitive, in memory), create, rename
     and delete. Create and rename run the uniqueness check and the write in one transaction
     on `muscle_groups`. Rename writes only `name`. Rename and delete of an unknown `id` write
     nothing and report `not-found`.
   - Deletion is a single function, `deleteMuscleGroup`, so `exercise-muscle-groups` can add
     its reference check inside the same transaction (Scope item 6).
3. **`/settings`: a `Muscle groups` section.** No new route. Placed after the `Settings` title
   and before `Storage and offline`, headed by an `h2` `Muscle groups`.
   - **Add:** a `Name` text field labelled `New muscle group` and an `Add` button (a `<form>`,
     so Enter submits). On success the group is stored, appears in the list, the field is
     cleared and keeps focus, ready for the next name.
   - **List:** one row per group, sorted A-Z case-insensitive, showing the name (long names
     wrap, `wrapTextStyle`) and two buttons, `Rename` and `Delete`, whose accessible names
     include the group (`Rename Chest`, `Delete Chest`). Empty state: `No muscle groups yet.`
     The list updates live (Dexie live query), including writes from another storva window.
   - **Rename (inline):** `Rename` turns that row into a text field labelled `Name` (pre-filled
     with the current name, focused) with `Save` and `Cancel`. Only one row is in rename mode
     at a time; opening another closes the first without saving. `Save` with a valid name
     writes it and returns the row to view mode with focus on its `Rename` button. `Cancel`
     or Escape changes nothing and returns focus to `Rename`. Saving the unchanged name is
     allowed and writes nothing.
   - **Delete:** `Delete` opens `ConfirmDialog` reading `Delete "<name>"? This can't be
     undone.` with `Delete` and `Cancel`. Confirming removes the record; focus moves to the
     `New muscle group` field. `Cancel` and Escape change nothing and return focus to the row's
     `Delete` button.
4. **Validation messages** (Security Guild input-validation rule; Quest Brief criterion 10).
   Shown below the field, linked with `aria-describedby`, field marked `aria-invalid="true"`,
   nothing written. The same rules and messages apply to Add and Rename:
   - empty or only spaces: `Enter a name.`
   - over 40 characters after normalisation: `Name must be 40 characters or fewer.`
   - same `nameKey` as another group: `A muscle group with this name already exists.`
     Renaming a group to its own name with different casing (`Chest` to `CHEST`) is allowed.
5. **Failures.** A failed write keeps what was typed and shows, as `role="alert"`:
   `Couldn't save the muscle group. Try again.` (add or rename) or
   `Couldn't delete the muscle group. Try again.` (delete), logged with `logEvent` (error name
   only). Rename or delete of a group deleted meanwhile (`not-found`) shows
   `This muscle group no longer exists.` and the row disappears with the live update.
6. **Deletion policy (Product/Ideation Guild, "Data and surfaces shared between features").**
   In this feature no record references a muscle group, so delete is a permanent hard delete
   after confirmation, never blocked. Policy for later features: **block** the delete while
   any exercise references the group (live records), naming the exercises, as
   `exercise-management` does for workouts. Finished sessions and history never block it.
   `exercise-muscle-groups` implements that check inside `deleteMuscleGroup`'s transaction.

## Out of scope
Boundaries with other backlog features:
- **`exercise-muscle-groups`** owns the exercise field that links an exercise to groups (its
  name and shape, e.g. an array of group `id`s), the picker on the exercise form, showing
  groups on `/exercises`, and the delete block of Scope item 6, including its message.
- **`progress-dashboard`** owns any statistic per muscle group, and how it treats a group with
  no exercises or exercises whose group was deleted.
- **`data-export-import`** owns exporting and importing `muscle_groups` (it is bound by Scope
  item 1, and its "replace all data" transaction must include this store).
- **`unreadable-exercise-records`** and its sibling slices own unreadable stored records; a
  malformed `muscle_groups` record is not handled specially here (Edge cases).

Minimum-scope calls for this iteration (Herald's own):
- A built-in starter list of muscle groups; the list starts empty (Open question 2).
- Hierarchy (e.g. `Legs` > `Quadriceps`), colours, icons, descriptions or manual ordering.
- Archive or soft-delete, undo, bulk add or bulk delete.
- A separate `/settings/muscle-groups` route or a Home navigation link to the list.
- A filter or search on the list.
- Primary versus secondary muscle group roles (that belongs to `exercise-muscle-groups`).

## Acceptance criteria
Fixture: injected clock `2026-12-17T10:00:00.000Z`; `fake-indexeddb`. Criterion 1 is unit tests,
2-6 component tests unless marked; "device" means Chrome on the developer's Android phone.

1. **Storage and schema.** A fresh database opens at `verno` 2 with the stores `exercises`,
   `meta`, `muscle_groups`, `workout_sessions` and `workouts`. A database created at version 1
   holding one exercise, one workout and one finished session opens at version 2 with those
   three records unchanged (deep-equal) and an empty `muscle_groups`. This criterion is what
   justifies changing `lib/db/storvaDatabase.test.ts` lines 34-46: `verno` 1 becomes 2 and the
   store list gains `muscle_groups`; the test name changes to match, and every other assertion
   in that file stays. `muscleGroupSchema` accepts `{ id: <UUID>, name: "Chest", createdAt:
   "2026-12-17T10:00:00.000Z", updatedAt: "2026-12-17T10:00:00.000Z" }`, turns name
   `"  Upper   back "` into `"Upper back"`, and refuses name `""`, `"   "` and a 41-character
   name; a 40-character name is accepted.
2. **List on `/settings`.** `/settings` shows the `h2` `Muscle groups` before the `h2`
   `Storage and offline`. With no groups it shows `No muscle groups yet.` With stored groups
   `chest`, `Back` and `Shoulders` the rows read `Back`, `chest`, `Shoulders` in that order,
   each with `Rename <name>` and `Delete <name>` buttons. A group written directly to the
   database (as another window would) appears with no reload.
3. **Add.** Typing `  Upper   back ` and pressing `Add` stores one record with name
   `Upper back`, a UUID `id`, and `createdAt` and `updatedAt` equal to the injected clock; the
   row appears, the field is empty and focused. Each of these stores nothing and shows the
   message under the field with `aria-invalid="true"`: empty or only spaces, `Enter a name.`;
   41 characters, `Name must be 40 characters or fewer.`; `CHEST` while `Chest` exists,
   `A muscle group with this name already exists.`
4. **Rename.** `Rename Chest`, then `Pecs` and `Save`, stores name `Pecs` with the same `id`
   and `createdAt` and a later `updatedAt`; focus is on `Rename Pecs`. Renaming `Chest` to
   `CHEST` is accepted. Renaming `Chest` to `back` while `Back` exists is refused with the
   duplicate message and writes nothing. `Cancel` and Escape leave the record unchanged.
   Opening `Rename Back` while `Chest` is in rename mode closes `Chest` without saving.
5. **Delete.** `Delete Chest` opens the dialog `Delete "Chest"? This can't be undone.`;
   `Cancel` changes nothing and focus returns to `Delete Chest`; `Delete` removes the record,
   the row disappears and focus is on `New muscle group`. A group deleted directly in the
   database while its rename field is open: `Save` writes nothing and shows
   `This muscle group no longer exists.`
6. **Failures and quality.** With a forced write failure, `Add` and `Save` show
   `Couldn't save the muscle group. Try again.` and keep the typed text; a failed delete shows
   `Couldn't delete the muscle group. Try again.`; the database is unchanged in each case. The
   section uses `styles/tokens.ts` and `styles/controls.ts`, all buttons are at least
   `sizing.touchTarget` tall, every state above passes the existing `vitest-axe` check, and all
   text is English. On the device, in airplane mode after one online visit, groups can be
   added, renamed and deleted on `/settings` and are still listed after the app is closed and
   reopened. *(manual on the device for the last sentence)*

## Edge cases
- **Double tap on `Add`, `Save` or the dialog's `Delete`.** One write only; the button is
  unavailable while the write runs (ref guard, as in `DeleteWorkoutSection`).
- **Two windows add `Chest` at once.** The uniqueness check and the write share one
  transaction, so the second gets the duplicate message.
- **Renamed in another window while its rename field is open.** The field keeps what the user
  typed; `Save` checks uniqueness against current data.
- **Unicode and markup in names** (`<b>Chest</b>`, emoji, `Glúteos`): stored as typed and
  shown as React text; an emoji counts as one character. `Gluteos` and `Glúteos` are distinct
  names (accents are not folded, as for exercises).
- **Very long pasted name** (10,000 characters): refused with the length message without
  freezing the form.
- **Many groups** (100): the list renders with no visible delay; no pagination.
- **Rollback after shipping.** Once the phone opens the database at version 2, a Vercel
  rollback to a version-1 build shows the existing blocking "newer version" screen (ADR 0004)
  rather than writing. This is expected behaviour, not a defect of this feature.
- **Malformed stored record** (only via DevTools or a future import bug). The list shows the
  stored `name` as text if it is a string; anything else is outside this feature (Out of scope).
- **Database blocked or still opening.** The section renders only once the shell's database
  guard reports the database open, like the other data screens.

## Open questions / assumptions
No Guild covers these product calls ("no Guild coverage — used judgment"); each is a Herald
default for the developer to confirm or override at the Checkpoint.
1. **Management lives inline in `/settings`**, as the backlog entry says, with inline rename
   and no new route. Alternative: a `/settings/muscle-groups` screen with its own create and
   edit forms, like `/exercises` (a new route; heavier, and pushes toward a split).
2. **The list starts empty.** The user types their own groups once. Alternative: seed a starter
   list on first open (e.g. Chest, Back, Shoulders, Biceps, Triceps, Legs, Glutes, Core), which
   needs a rule for "deleted all, do they come back?" and for imports.
3. **Deletion policy for later features: block** while any exercise references the group,
   enforced by `exercise-muscle-groups`. Alternatives: cascade (remove the group from those
   exercises after a confirmation listing them), or soft-delete. Blocking never changes an
   exercise silently and can be relaxed later without a migration.
4. **References by `id`, not name.** A rename is then seen everywhere at once, including in the
   future dashboard. Alternative: store a name snapshot in history (not needed, since history
   does not record muscle groups).
5. **Name rules:** 1 to 40 characters, unique ignoring case and whitespace, accents kept.
   Alternative: 60 characters like exercises.
6. **Section order on `/settings`:** `Muscle groups` first, `Storage and offline` second, since
   the list is edited and the status is only read. Alternative: after it.
7. **No limit on how many groups exist.** Assumption: personal scale, well under 100.
8. **Wording** of the empty state, dialog, validation and failure messages in Scope 3-5.
9. **Architecture follow-up.** Adding a store is a schema change: `docs/architecture.md` 4.3
   (data model) and 4.5 (the import transaction's store list) should name `muscle_groups`.
   Herald proposes Artificer updates those lines with the code; whether it also needs an ADR is
   Loremaster's call (Documentation Guild, "ADR format"). Herald has not edited either file.
10. **Size.** Checked against "Feature size: one Artificer pass": six criteria, no new route or
    screen, no new `/lib` module (new files in existing `lib/domain`, `lib/db`), and no part
    useful on its own without the others (a list you can only add to is not worth shipping
    alone). Kept whole.
