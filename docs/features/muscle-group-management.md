# Feature Brief: muscle-group-management

> Status: draft, revised after Herald's Checkpoint (developer answers of 2026-12-17);
> awaiting approval.

Written by Herald (Feature Brief Mode) during `/quest-forge muscle-group-management`. Backlog
entry: `docs/feature-backlog.md`, **muscle-group-management**, one of the six experience
features requested on 2026-12-14. At the Checkpoint the developer asked for a dedicated screen
and a default list of eleven groups, and approved the other proposals (Open questions).
`exercise-muscle-groups` (needs this feature) and `progress-dashboard` (needs both) build on it.

## Title
Muscle group management: a `/settings/muscle-groups` screen to add, rename, delete and list
muscle groups, starting from eleven default groups, the list exercises will later pick from.

## Context
The Quest Brief's "Plan" goal is a personal exercise library, and its "Review" goal shows what
was done. The developer wants to see progress per muscle group (`progress-dashboard`), which
first needs a user-maintained list of muscle groups that exercises can be linked to
(`exercise-muscle-groups`). This feature builds only that list, its storage and its screen.

**What exists today:**
- The Dexie database has one version, `version(1)`, with stores `exercises`, `workouts`,
  `workout_sessions` and `meta` (`lib/db/storvaDatabase.ts`). Timestamps come from the
  `creating`/`updating` hooks. Older code that meets a newer database shows the blocking
  "newer version" screen (architecture 4.2, ADR 0004). Tests simulate that newer database with
  `NEWER_SCHEMA_STORES` and `NEWER_NATIVE_VERSION` (20, Dexie version 2) in
  `testing/rawIndexedDb.ts`.
- `/settings` (`app/settings/page.tsx`) shows `ScreenNav` (Home), the `Settings` title and one
  section, `Storage and offline` (`components/StorageStatusSection.tsx`).
- Sub-screens are static nested routes with a `ScreenNav` of `Home` plus `Back to <area>`
  (`app/exercises/edit/page.tsx`); every route is precached automatically (ADR 0003).
- Shared name rules: `createNameSchema`, `normalizeName`, `nameKey`, `isNameTaken` and
  `sortByName` (fixed `en` collator, case- and accent-insensitive order) in `lib/domain/`.
  `ConfirmDialog`, `TextField` and `FieldError` in `components/`.

**Modules this likely touches** (`docs/codemap.md`): a new `lib/domain/muscleGroup.ts` (schema
and the default names); `lib/db/storvaDatabase.ts` (version 2, seeding) and new `lib/db`
repository functions (list, create, rename, delete); a new `hooks/useMuscleGroupList.ts`; new
components for the screen (e.g. `MuscleGroupsScreen.tsx`, a row and an add form if needed for
size) and a `MuscleGroupsLinkSection.tsx` for `/settings`; a new
`app/settings/muscle-groups/page.tsx`; `app/settings/page.tsx`; `testing/rawIndexedDb.ts`;
their tests; `docs/codemap.md`; `docs/architecture.md` 4.3 and 4.5 (Open question 9).

## Scope
1. **Muscle group record and schema (owned by this feature; the contract later features use).**
   - One Zod schema, `muscleGroupSchema`, in `lib/domain/muscleGroup.ts`; the TypeScript type
     is inferred from it. Fields: `id` (UUID string, `crypto.randomUUID()`), `name`,
     `createdAt`, `updatedAt` (ISO 8601 UTC ending in `Z`, set by the hooks). No other field;
     a seeded record is not marked as such.
   - `name` uses `createNameSchema`: normalised (trimmed, internal whitespace runs collapsed),
     then 1 to 40 characters counted in code points. Unique among muscle groups by `nameKey`
     (case and whitespace folded, accents not), as for exercises and workouts.
   - These rules are part of the domain schema, not only of the form. `data-export-import`
     must export `muscle_groups` and validate imported groups with this schema;
     `exercise-muscle-groups` and `progress-dashboard` only read groups, and refer to a group
     by its `id`, never by its name (names can change).
2. **Storage (`lib/db`).**
   - `lib/db/storvaDatabase.ts` adds `version(2)` declaring a new store `muscle_groups: "id"`,
     with the four existing stores unchanged. The `version(1)` block is not edited (ADR 0001).
     The table is typed with the inferred record and gets the existing timestamp hooks.
   - Repository functions: list all (sorted with `sortByName`), create, rename and delete.
     Create and rename run the uniqueness check and the write in one transaction on
     `muscle_groups`. Rename writes only `name`. Rename and delete of an unknown `id` write
     nothing and report `not-found`.
   - Deletion is a single function, `deleteMuscleGroup`, so `exercise-muscle-groups` can add
     its reference check inside the same transaction (Scope item 7).
3. **Default groups (seed).** The names, exactly as the developer wrote them, kept in this
   order in one constant in `lib/domain/muscleGroup.ts`: `Peito`, `Costas`, `Ombros`, `Bíceps`,
   `Tríceps`, `Antebraço`, `Quadríceps`, `Posterior de Coxa`, `Glúteos`, `Panturrilha`,
   `Abdômen (Core)`. All are 1 to 17 characters and have distinct `nameKey`s, so each passes
   `muscleGroupSchema`.
   - **When:** exactly once per database, when it reaches version 2: in the `version(2)`
     `.upgrade()` step for a database created at version 1, and in Dexie's `populate` event
     for a database created fresh at version 2. Both call one shared seed function; each
     record gets a new UUID and the hooks' timestamps. The seed is written in the same
     version-change transaction, so a failed upgrade leaves the database at version 1 with
     nothing seeded.
   - **Never again:** no later open, later Dexie version, import or app update re-creates a
     default. Seeded records are ordinary records: the user can rename or delete any of them,
     and a deleted or renamed default stays deleted or renamed. Deleting all groups leaves the
     list empty. There is no "restore defaults" action (Out of scope).
   - **Order:** the list is shown A-Z like every other list (Scope item 4), not in the order
     given; the given order only fixes the constant and the order records are written in.
4. **Screen `/settings/muscle-groups`** (`app/settings/muscle-groups/page.tsx`, static, no
   query parameters). Page title `Muscle groups | storva`; `ScreenNav` with `Home` (`/`) and
   `Back to settings` (`/settings`); one `h1` `Muscle groups` in `colors.accentSettings`
   (`areaTitleStyle`). It renders once the shell's database guard reports the database open.
   - **Reached from `/settings`:** a new section headed by the `h2` `Muscle groups`, placed
     after the `Settings` title and before `Storage and offline`, holding one link
     `Manage muscle groups` to `/settings/muscle-groups`. The link is outside the `Main`
     navigation. No link from Home.
   - **Add:** a text field labelled `New muscle group` and an `Add` button (a `<form>`, so
     Enter submits), above the list. On success the group is stored, appears in the list, the
     field is cleared and keeps focus, ready for the next name.
   - **List:** one row per group, sorted with `sortByName`, showing the name (long names wrap,
     `wrapTextStyle`) and two buttons, `Rename` and `Delete`, whose accessible names include
     the group (`Rename Peito`, `Delete Peito`). Empty state: `No muscle groups yet.` The list
     updates live (Dexie live query), including writes from another storva window.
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
5. **Validation messages** (Security Guild input-validation rule; Quest Brief criterion 10).
   Shown below the field, linked with `aria-describedby`, field marked `aria-invalid="true"`,
   nothing written. The same rules and messages apply to Add and Rename:
   - empty or only spaces: `Enter a name.`
   - over 40 characters after normalisation: `Name must be 40 characters or fewer.`
   - same `nameKey` as another group: `A muscle group with this name already exists.`
     Renaming a group to its own name with different casing (`Peito` to `PEITO`) is allowed.
6. **Failures.** A failed write keeps what was typed and shows, as `role="alert"`:
   `Couldn't save the muscle group. Try again.` (add or rename) or
   `Couldn't delete the muscle group. Try again.` (delete), logged with `logEvent` (error name
   only). Rename or delete of a group deleted meanwhile (`not-found`) shows
   `This muscle group no longer exists.` and the row disappears with the live update.
7. **Deletion policy (Product/Ideation Guild, "Data and surfaces shared between features").**
   In this feature no record references a muscle group, so delete is a permanent hard delete
   after confirmation, never blocked; defaults are no exception. Policy for later features:
   **block** the delete while any exercise references the group (live records), naming the
   exercises, as `exercise-management` does for workouts. Finished sessions and history never
   block it. `exercise-muscle-groups` implements that check inside `deleteMuscleGroup`'s
   transaction.

## Out of scope
Boundaries with other backlog features:
- **`exercise-muscle-groups`** owns the exercise field that links an exercise to groups (its
  name and shape, e.g. an array of group `id`s), the picker on the exercise form, showing
  groups on `/exercises`, and the delete block of Scope item 7, including its message.
- **`progress-dashboard`** owns any statistic per muscle group, and how it treats a group with
  no exercises or exercises whose group was deleted.
- **`data-export-import`** owns exporting and importing `muscle_groups`. It is bound by Scope
  item 1, its "replace all data" transaction must include this store, and it is bound by
  Scope item 3: an import replaces `muscle_groups` with the file's groups (an empty list stays
  empty) and never seeds defaults. No export file without `muscle_groups` can exist, since
  export is not built yet.
- **`unreadable-exercise-records`** and its sibling slices own unreadable stored records; a
  malformed `muscle_groups` record is not handled specially here (Edge cases).

Minimum-scope calls for this iteration (Herald's own):
- A "restore defaults" action, or re-seeding defaults the user deleted.
- Translated or English variants of the default names (Open question 11).
- Hierarchy (e.g. `Legs` > `Quadríceps`), colours, icons, descriptions or manual ordering.
- Archive or soft-delete, undo, bulk add or bulk delete.
- A Home navigation link to the screen; separate create or edit routes.
- A filter or search on the list.
- Primary versus secondary muscle group roles (that belongs to `exercise-muscle-groups`).

## Acceptance criteria
Fixture: injected clock `2026-12-17T10:00:00.000Z`; `fake-indexeddb`. "Seed cleared" means the
test deletes the eleven seeded records before writing its own. Criteria 1-2 are unit tests,
3-6 component tests unless marked; "device" means Chrome on the developer's Android phone.

1. **Storage, schema and existing tests.** A fresh database opens at `verno` 2 with the stores
   `exercises`, `meta`, `muscle_groups`, `workout_sessions` and `workouts`. A database created
   at version 1 holding one exercise, one workout and one finished session opens at version 2
   with those three records unchanged (deep-equal). `muscleGroupSchema` accepts `{ id: <UUID>,
   name: "Peito", createdAt: "2026-12-17T10:00:00.000Z", updatedAt:
   "2026-12-17T10:00:00.000Z" }`, turns name `"  Posterior   de Coxa "` into
   `"Posterior de Coxa"`, accepts a 40-character name, and refuses `""`, `"   "` and a
   41-character name. This criterion justifies exactly these test changes:
   `lib/db/storvaDatabase.test.ts` lines 34-46 (`verno` 1 becomes 2, the store list gains
   `muscle_groups`, the test name follows); and `testing/rawIndexedDb.ts` lines 153-175, where
   the simulated newer database becomes Dexie version 3 (`NEWER_NATIVE_VERSION` 30;
   `NEWER_SCHEMA_STORES` = the five version-2 stores plus `body_measurements`), so
   `components/AppShell.test.tsx`, `hooks/useDatabaseGuard.test.ts` and
   `lib/db/openStorvaDatabase.test.ts` still simulate a newer database. Every other assertion
   in those four files stays.
2. **Default groups, once.** A fresh database, and a version-1 database upgraded to version 2,
   each hold exactly eleven `muscle_groups` records named `Peito`, `Costas`, `Ombros`,
   `Bíceps`, `Tríceps`, `Antebraço`, `Quadríceps`, `Posterior de Coxa`, `Glúteos`,
   `Panturrilha`, `Abdômen (Core)` (byte-equal), each with a distinct UUID `id`, `createdAt`
   and `updatedAt` equal to the injected clock, and each passing `muscleGroupSchema`. After
   `Peito` is deleted and `Costas` renamed to `Back`, closing and reopening the database
   leaves ten records, including `Back`, without `Peito` or `Costas`. After all eleven are
   deleted, closing and reopening leaves `muscle_groups` empty.
3. **Navigation and list.** `/settings` shows the `h2` `Muscle groups` before the `h2`
   `Storage and offline`, with the link `Manage muscle groups` to `/settings/muscle-groups`;
   every assertion in `app/settings/page.test.tsx` stays (the `Main` navigation still holds
   only `Home`). `/settings/muscle-groups` has the title `Muscle groups | storva`, a single
   `h1` `Muscle groups` coloured `colors.accentSettings`, and a `Main` navigation passing
   `expectScreenNavIcons([["Home", "/"], ["Back to settings", "/settings"]])`. With the seed
   only, the rows read `Abdômen (Core)`, `Antebraço`, `Bíceps`, `Costas`, `Glúteos`, `Ombros`,
   `Panturrilha`, `Peito`, `Posterior de Coxa`, `Quadríceps`, `Tríceps`, each with
   `Rename <name>` and `Delete <name>` buttons. Seed cleared: no groups shows
   `No muscle groups yet.`; groups `chest`, `Back`, `Shoulders` read `Back`, `chest`,
   `Shoulders`. A group written directly to the database (as another window would) appears
   with no reload.
4. **Add.** Typing `  Upper   back ` and pressing `Add` stores one record with name
   `Upper back`, a UUID `id`, and `createdAt` and `updatedAt` equal to the injected clock; the
   row appears, the field is empty and focused. Each of these stores nothing and shows the
   message under the field with `aria-invalid="true"`: empty or only spaces, `Enter a name.`;
   41 characters, `Name must be 40 characters or fewer.`; `PEITO` while `Peito` exists,
   `A muscle group with this name already exists.`
5. **Rename and delete.** `Rename Peito`, then `Chest` and `Save`, stores name `Chest` with the
   same `id` and `createdAt` and a later `updatedAt`; focus is on `Rename Chest`. Renaming
   `Peito` to `PEITO` is accepted. Renaming `Peito` to `costas` is refused with the duplicate
   message and writes nothing. `Cancel` and Escape leave the record unchanged. Opening
   `Rename Costas` while `Peito` is in rename mode closes `Peito` without saving.
   `Delete Peito` opens the dialog `Delete "Peito"? This can't be undone.`; `Cancel` changes
   nothing and focus returns to `Delete Peito`; `Delete` removes the record, the row
   disappears and focus is on `New muscle group`. A group deleted directly in the database
   while its rename field is open: `Save` writes nothing and shows
   `This muscle group no longer exists.`
6. **Failures and quality.** With a forced write failure, `Add` and `Save` show
   `Couldn't save the muscle group. Try again.` and keep the typed text; a failed delete shows
   `Couldn't delete the muscle group. Try again.`; the database is unchanged in each case. The
   screen and the `/settings` section use `styles/tokens.ts` and `styles/controls.ts`, all
   buttons and the link are at least `sizing.touchTarget` tall, every state above passes the
   existing `vitest-axe` check, and all UI text is English (the default names are data, Open
   question 11). On the device, after updating from a version-1 build with existing data, the
   eleven defaults are listed and the exercises, workouts and history are intact; in airplane
   mode after one online visit, `/settings/muscle-groups` opens and groups can be added,
   renamed and deleted, still listed after the app is closed and reopened. *(manual on the
   device for the last sentence)*

## Edge cases
- **Double tap on `Add`, `Save` or the dialog's `Delete`.** One write only; the button is
  unavailable while the write runs (ref guard, as in `DeleteWorkoutSection`).
- **Two windows add `Chest` at once.** The uniqueness check and the write share one
  transaction, so the second gets the duplicate message.
- **Renamed in another window while its rename field is open.** The field keeps what the user
  typed; `Save` checks uniqueness against current data.
- **Unicode and markup in names** (`<b>Chest</b>`, emoji, `Glúteos`): stored as typed and
  shown as React text; an emoji counts as one character. `Gluteos` is accepted while
  `Glúteos` exists (accents are not folded, as for exercises), and the two sort next to each
  other.
- **User adds a group whose name equals a deleted default** (`Peito` after deleting it): an
  ordinary new record with a new `id`; nothing links it to the old one.
- **Upgrade interrupted or failing** (tab closed, quota error during the version change): the
  transaction aborts, the database stays at version 1 with no partial seed, and the next open
  retries the whole upgrade. The open error is shown by the existing shell guard.
- **Another window still runs a version-1 build during the upgrade.** Handled by the existing
  version-change and "newer version" behaviour (`pwa-offline-shell`, ADR 0004); nothing new.
- **Very long pasted name** (10,000 characters): refused with the length message without
  freezing the form.
- **Many groups** (100): the list renders with no visible delay; no pagination.
- **Rollback after shipping.** Once the phone opens the database at version 2, a Vercel
  rollback to a version-1 build shows the existing blocking "newer version" screen (ADR 0004)
  rather than writing. This is expected behaviour, not a defect of this feature.
- **Malformed stored record** (only via DevTools or a future import bug). The list shows the
  stored `name` as text if it is a string; anything else is outside this feature (Out of scope).
- **Database blocked or still opening.** The screen's content renders only once the shell's
  database guard reports the database open, like the other data screens; the `/settings` link
  section is static and always shown.

## Open questions / assumptions
**Settled at Herald's Checkpoint (developer, 2026-12-17)** and reflected above:
1. **Dedicated screen** (was: inline in `/settings`). Herald chose the route
   `/settings/muscle-groups`, reached by a `Manage muscle groups` link in a `Muscle groups`
   section of `/settings`, matching the nested static routes of `/exercises` (architecture
   2.1). Rename stays inline on that screen; no separate edit route. The backlog entry's
   wording ("in `/settings`") should be updated by the skill (Herald was asked not to edit
   the backlog in this pass).
2. **Eleven default groups** (was: the list starts empty), seeded once as in Scope item 3,
   never re-created, ordinary editable records. Herald's calls: the list stays A-Z rather than
   in the given order, so user-added groups have an obvious place; no "restore defaults".
3. **Deletion policy: block** while any exercise references the group. Approved.
4. **References by `id`, not name.** Approved.
5. **Name rules:** 1 to 40 characters, unique ignoring case and whitespace, accents kept.
   Approved; all eleven defaults satisfy them.
6. **Section order on `/settings`:** `Muscle groups` first, `Storage and offline` second.
   Approved; it now holds only the link.

**Herald defaults that stand** ("no Guild coverage — used judgment"):
7. **No limit on how many groups exist.** Assumption: personal scale, well under 100.
8. **Wording** of the link, empty state, dialog, validation and failure messages (Scope 4-6).
9. **Architecture follow-up.** Adding a store and a seed is a schema change:
   `docs/architecture.md` 4.3 (data model: `muscle_groups`, seeded once at version 2) and 4.5
   (the import transaction's store list) should name it. Herald proposes Artificer updates
   those lines with the code; whether it also needs an ADR is Loremaster's call
   (Documentation Guild, "ADR format"). Herald has not edited either file.
10. **Size.** Re-checked against "Feature size: one Artificer pass" after the changes: six
    criteria, exactly one new route (`/settings/muscle-groups`), no new `/lib` module (new
    files in the existing `lib/domain` and `lib/db`), and no part useful on its own (a seeded
    list nobody can edit, or a screen with no storage, is not worth shipping alone). Kept
    whole; it is at the limit on two signals, so any further addition means a split.

**New, for the developer to confirm:**
11. **Portuguese default names versus "English only".** The Code Style Guild's Language rule
    and Quest Brief criterion 10 require English UI text, and the defaults are hard-coded
    strings shown in the UI. Herald's default: treat them as user data the developer chose
    (like a name typed into the form), seeded exactly as written; every label, message and
    heading stays English. Alternative: English defaults (`Chest`, `Back`, `Shoulders`,
    `Biceps`, `Triceps`, `Forearms`, `Quadriceps`, `Hamstrings`, `Glutes`, `Calves`,
    `Abs (Core)`). If the developer keeps Portuguese, this line is the record Warden's
    language check reads; no Quest Brief amendment is needed under Herald's reading.
