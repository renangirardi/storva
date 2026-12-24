# Feature Brief: unreadable-muscle-group-records

> Status: approved at the Herald Checkpoint on 2026-12-24, with all six recommended answers.

Written by Herald (Feature Brief Mode). Backlog entry: `docs/feature-backlog.md`,
**unreadable-muscle-group-records**. It resolves row 37 of `docs/conformance.md`.

## Title
Unreadable muscle groups: a damaged muscle group is listed as `Unreadable muscle group` with a
Delete, and no longer breaks the screens that use groups or blocks adding and renaming.

## Context
The Quest Brief's "Plan" and "Review" capabilities both use muscle groups: every saved exercise
needs one, and `/progress` counts by them. Today one damaged group (from an import, old data or
DevTools) can break those screens.

**What exists today** (read in the code on 2026-12-24 at 57e1507; nothing was run or reproduced).
`listMuscleGroups.ts` (9) and `readTrainingFrequencyInputs.ts` (47) return every record unchecked.

| Damage | Lists of groups | `Add`, and renaming another group |
| --- | --- | --- |
| `name` missing, `null` or `true` | Blank name, `Rename undefined` or similar | Fails |
| `name` is a number | The number | Fails |
| `name` is an object or a date | React throws: the whole screen breaks | Out of reach |
| `name` blank, or over 40 characters | Blank, or the long text | Works |
| Bad `createdAt` or `updatedAt` | Normal | Works |
| `id` isn't a UUID, any key type | Normal, but an exercise can't be saved with it | Works |

- "Lists of groups" are `/settings/muscle-groups` and the picker of both exercise forms, always;
  `/exercises`, when a listed exercise has the group; `/progress`, when the group has figures.
  `app/` has no `error.tsx`, so nothing catches the error.
- "Fails" is `Couldn't save the muscle group. Try again.`: `isNameTaken` compares with every record,
  and `normalizeName` throws on a name that isn't text. Saving a name unchanged still works.
- `Rename` can repair a damaged name today, if the screen shows and no other name is damaged.
- `deleteMuscleGroup.ts` works by key and is blocked while an exercise is linked. No link is ever
  removed by a delete. A link to a group that doesn't exist is ignored everywhere and dropped by the
  exercise's next save.
- `findMissingMuscleGroupIds.ts` only checks that a chosen group exists, not that it is readable.
- Two keys such as `5` and `"5"` give two rows the same React key. A date, array or binary key is a
  new object on each read, so comparing it with `===` fails.
- Seeding runs only while the database is created or upgraded (ADR 0011), and reads no record.

Modules it likely touches (`docs/codemap.md`, `muscle-group-management`, `exercise-muscle-groups`
and `progress-dashboard` rows):
- one new pure module in `lib/domain/` (the check), and `trainingFrequency.ts` (one text);
- `lib/db/`: `listMuscleGroups`, `createMuscleGroup`, `renameMuscleGroup`, `deleteMuscleGroup`,
  `findMissingMuscleGroupIds`, `findMuscleGroupExerciseNames`, `readTrainingFrequencyInputs` and
  `logUnreadableRecord`, extended in place;
- `hooks/{useMuscleGroupList,useMuscleGroupRename,useTrainingFrequency}.ts` and a new delete hook;
- `components/{MuscleGroupsScreen,ProgressScreen}.tsx`, and new ones for the section and its item.

**Size limits.** `ExerciseForm.tsx` and `EditExerciseScreen.tsx` are in `eslint-suppressions.json`
and may not grow; neither needs a change. No new shared style is needed in `styles/controls.ts`.
`docs/codemap.md` (150 lines) and `docs/architecture.md` (300) are full: edit them in place.

No schema, store, Dexie version, seed or route changes.

## Scope
1. **Readability rule.** A muscle group is readable when it passes the whole `muscleGroupSchema`.
   Any failure makes it unreadable, including a bad `id`, `createdAt` or `updatedAt`. The check is
   pure, takes one record and never throws. No field is left out, unlike
   `muscleGroupIds` for exercises.
2. **What readers receive.** `listMuscleGroups` and `useMuscleGroupList` keep their return type and
   order, but hold readable groups only, each exactly as stored. `/settings/muscle-groups` also gets
   the unreadable ones, from the same live read. A database error still fails the whole read.

   | Screen | With an unreadable group |
   | --- | --- |
   | Exercise forms | Not offered, and never shown as checked |
   | `/exercises` badges | Not shown; `No muscle groups` if the exercise has no other |
   | `/progress` | No row in either section; see item 8 |

   This is how these screens already treat a link to a group that doesn't exist.
3. **Section on `/settings/muscle-groups`.** When at least one group is unreadable, a section with
   the `h2` `Unreadable muscle groups` comes first, above `New muscle group`. Each item shows:
   - `Unreadable muscle group`;
   - the stored name as plain text, only if it passes `muscleGroupNameSchema`. No other stored value
     is shown;
   - `storva can't read this muscle group, so it can't be renamed or chosen. Nothing has been
     deleted.`
   - a `Delete muscle group` button with the existing delete icon. There is no `Rename`.

   Its accessible name is `Delete muscle group that can't be read`, plus `, <i> of <n>` when there
   is more than one. Named items come first, A-Z; ties and unnamed ones are in primary-key order.
   With no readable group, `No other muscle groups.` replaces `No muscle groups yet.`
4. **Delete** follows `Delete <name>`, inside the item:
   - Linked exercises are checked first. If there are any, no dialog opens and the item shows, as
     `role="alert"`, the existing `This muscle group is used by these exercises: <names>. Remove it
     from them first.` and one more line: `It isn't shown on them. Open each one, check its muscle
     groups and save it.` Saving such an exercise already drops the link, even with nothing else
     changed; with no other group checked, one must be chosen.
   - Otherwise `ConfirmDialog` opens, focus on `Cancel`, with `Delete` / `Cancel` and the existing
     `Delete "<name>"? This can't be undone.` Without a usable name it is `Delete the muscle group
     that can't be read? This can't be undone.`
   - `Delete` uses the stored key, never converted to text. One transaction over `muscle_groups` and
     `exercises` checks again that the record exists, is still unreadable and has no linked
     exercise. If it is gone or readable by now, nothing is deleted, the dialog closes and the
     screen follows the database.
   - An exercise is linked if its `muscleGroupIds` is a list holding that key, same type and value.
   - A failure keeps the record, closes the dialog and shows `Couldn't delete the muscle group. Try
     again.` It logs the existing messages, with the error name only.
   - Exercises are never written, and no default group is ever re-created.
5. **Focus.** Cancel, Escape, a failure and a block return focus to that item's button. Once the
   item is gone after `Delete`, or leaves because another window deleted or repaired the record
   while the dialog was open, focus goes to the `Unreadable muscle groups` heading or, without one,
   to `New muscle group`.
6. **Name checks.** `createMuscleGroup` and `renameMuscleGroup` compare with readable groups only. A
   damaged group neither throws nor reserves its name.
7. **Writes check the record again**, inside their transaction:
   - Renaming a group that can't be read by now writes nothing and shows the explanation of item 3
     as an alert in the row, until the live read replaces the row.
   - Saving an exercise with a chosen group that can't be read by now writes nothing and shows the
     existing `A chosen muscle group no longer exists. Check your choice and save again.`
8. **`/progress`** adds `Unreadable muscle groups left out: <n>.`, after both group sections and
   before `Unreadable workout records skipped: <n>.`:
   - formula: `muscle_groups` records that fail the rule of item 1, linked to an exercise or not;
   - no time window; a whole number; at 0 there is no line. With `No finished workouts yet.` there
     is no line either, because no group figure shows;
   - `Exercises not counted toward any muscle group` keeps its formula: an exercise whose only
     groups are unreadable now counts there. `All workouts` never changes.
9. **Log.** Every reader above logs one `warn`, `Muscle group can't be read`, per unreadable group,
   with `{ issuePaths }` only: never stored values, names or keys. It is at most once per key per
   app run, shared by all of them.

**Shared data.** `muscle-group-management` owns the `muscle_groups` record, its ranges and its
deletion policy: blocked while an exercise is linked, otherwise a permanent delete. All of that
applies here. `data-export-import` also writes these records.

**How this differs from the exercise and workout slices.** A group is linked from exercises that
stay readable, and those screens stop showing it, so the block message says how to remove the link.
Delete only also takes away a repair that works today (`Rename`); see question 1.

## Out of scope
- **`data-export-import`** owns refusing damaged records on import.
- **`focus-on-unavailable-controls`** owns focus on a button that becomes `disabled`.
- **`database-close-handling`** owns a database closed by the browser.
- **`matching-test-files`** owns the same-named test files these modules still lack.
- Repairing or renaming a damaged group, viewing its raw data, deleting several at once, or undo.
- Removing links from exercises automatically, or replacing one group with another in all of them.
- Marking on `/exercises` or in the form that a linked group is unreadable.

## Acceptance criteria
Fixture: the seeded groups. Damaged records are written straight to IndexedDB, past the schemas.
"Null-name `Peito`" is the seeded `Peito` with `name: null`; "bad-date `Peito`" has `createdAt:
"yesterday"` instead, so its name stays usable. Each keeps its `id`.

1. **Readability rule. This changes `muscle-group-management`'s "Malformed stored record" Edge case,
   which listed any text name.** Unit tests of the pure check cover each row, starting from a valid
   `Peito`. None throws.

   | Damage | Result | `issuePaths` |
   | --- | --- | --- |
   | None, an extra unknown field, or the name `"  Peito "` | Readable, as stored | none |
   | `name` missing, `null`, `5`, `{}`, `""`, `"   "`, or 41 characters | Unreadable | `name` |
   | `createdAt: "yesterday"` | Unreadable | `createdAt` |
   | `updatedAt` missing | Unreadable | `updatedAt` |
   | `id: 5` or `id: "chest"` | Unreadable | `id` |

2. **The section.** With bad-date `Peito` and `Costas` with `name: {}`, `/settings/muscle-groups`:
   - shows the `Unreadable muscle groups` section before `New muscle group`, with two items: the
     first shows `Peito`, the second no name. Each has the explanation and no `Rename`;
   - names the buttons `Delete muscle group that can't be read, 1 of 2` and `…, 2 of 2`;
   - lists the other nine groups as normal rows, which can be renamed and deleted.

   With only null-name `Peito` stored, it shows the section and `No other muscle groups.`, not `No
   muscle groups yet.`, and the button is `Delete muscle group that can't be read`.
3. **Delete, by any key.** From the first state of criterion 2, with no exercise linked:
   - the first button opens `Delete "Peito"? This can't be undone.` with focus on `Cancel`. `Cancel`
     and Escape delete nothing and return focus to the button;
   - `Delete` removes that record only, and focus goes to the `Unreadable muscle groups` heading.
     Two quick taps make one delete;
   - the item left asks `Delete the muscle group that can't be read? This can't be undone.` Deleting
     it removes the section, and focus goes to `New muscle group`;
   - with otherwise valid groups under the keys `5` and `"5"`, deleting the item of `5` leaves
     `"5"`. A date, an array, a binary key and `""` work too;
   - reopening the database afterwards re-creates no group.
4. **Blocked, changed or failed delete.** For null-name `Peito`:
   - linked to `Bench press` (also linked to `Tríceps`) and `Push-up` (to nothing else), the button
     opens no dialog, deletes nothing and shows `This muscle group is used by these exercises: Bench
     press, Push-up. Remove it from them first.` and then `It isn't shown on them. Open each one,
     check its muscle groups and save it.` The same shows, with focus on the button, when they were
     linked while the dialog was open;
   - `Save` on `Bench press` with nothing changed stores only `Tríceps`. On `Push-up` it shows
     `Choose at least one muscle group.` until one is checked. `Peito` can then be deleted;
   - if another window repaired it, whether or not this window has seen it, it is kept, the dialog
     closes and it becomes a normal row. If it was already deleted, the dialog closes. Neither shows
     an error, and focus is on `New muscle group`;
   - if the delete fails, the record stays, `Couldn't delete the muscle group. Try again.` shows and
     focus is on the button.
5. **Adding, renaming and exercises. This changes `muscle-group-management`'s unique names: only
   readable groups count.**
   - With `Costas` at `name: {}` and bad-date `Peito` stored, adding `Back` works, renaming `Ombros`
     to `Shoulders` works, and adding `Peito` stores a second record. `BACK` still shows `A muscle
     group with this name already exists.` The damaged records are unchanged.
   - With `Rename Peito` open and the damage not yet seen by this window, `Save` with `Chest` writes
     nothing and shows the explanation of scope item 3 as an alert.
   - With `Costas` at `name: {}`, the create and the edit form offer the other ten groups.
     `/exercises` shows the badge `Tríceps` for an exercise linked to both, and `No muscle groups`
     for one linked to `Costas` only.
   - If a checked `Peito` was damaged and this window has not seen it, `Save` on either form stores
     nothing, keeps what was typed and shows `A chosen muscle group no longer exists. Check your
     choice and save again.`
6. **`/progress`, log, existing tests and quality.**
   - **Worked example:** the one of `progress-dashboard` (`seedWorkedExample`), which has a session
     exactly on the window's edge, one outside it and an unreadable one, with null-name `Peito`.
     `All workouts` still shows `5 in the last 4 weeks · 1.3 per week`. `By muscle group` shows
     `Tríceps` at `3 in the last 4 weeks · 0.8 per week`, then `Glúteos` and `Quadríceps` at
     `2 in the last 4 weeks · 0.5 per week`. `Load increase by muscle group` shows `Glúteos`,
     `Quadríceps` and `Tríceps`, each `0% in the last 12 weeks · 1 exercise`. The notes are
     `Exercises not counted toward any muscle group: 3 (no muscle groups, or deleted).`,
     `Unreadable muscle groups left out: 1.` and `Unreadable workout records skipped: 1.`
   - Opening `/settings/muscle-groups`, `/exercises/new` and `/progress` in one app run with
     null-name `Peito` logs one `warn`, `Muscle group can't be read`, with `issuePaths` `["name"]`
     and no key.
   - No existing test changes (see below). The new states pass the existing `vitest-axe` check, also
     with the dialog open and with the blocked message. Buttons are at least `sizing.touchTarget`
     tall, a long name wraps, and styles come from `styles/`. `eslint-suppressions.json` gets no new
     entry or higher count, and no file listed in it grows.

### Changes to existing tests
**None found, so none to authorise**, by reading the tests that store or read muscle groups. Every
group they store has a UUID, a valid name and the hooks' timestamps. If one fails, Artificer reports
it instead of changing it. Nearby tests that must stay as they are:
- `lib/db/muscleGroupRepository.test.ts` 54-62 and 135-142: readable duplicates are still refused;
- `lib/db/exerciseMuscleGroupsStorage.test.ts` 18-56 and `findMuscleGroupExerciseNames.test.ts`
  29-76: the results for text keys keep their exact shape;
- `lib/db/readTrainingFrequencyInputs.test.ts` 28-45: eleven groups, A-Z;
- `components/MuscleGroupsScreen.unreadable.test.tsx` 52-74: a readable group linked to unreadable
  exercises shows only the first line of scope item 4;
- `components/MuscleGroupsScreenInUseEdgeCases.test.tsx` 70-92: one read of `exercises` per check;
- the tests that make `db.muscleGroups` `add`, `update`, `get`, `delete` or `toArray` fail, and
  those that delete a group inside `bulkGet` (`EditExerciseScreenMuscleGroups.test.tsx` 106-127,
  `ExerciseMuscleGroupsEdgeCases.test.tsx` 56-83): keep those calls.

## Edge cases
- **All groups unreadable.** The exercise forms and `/progress` say `No muscle groups yet.` with
  `Manage muscle groups`, which leads to the section. `/progress` also shows the note.
- **Only a timestamp is bad.** The group works today. It becomes delete only, as for exercises.
- **A linked exercise is itself unreadable.** The message names it as today, such as `Bench press
  (unreadable)`. It can't be saved, so it has to be deleted.
- **A key that isn't a UUID.** Only a damaged `muscleGroupIds` can hold it. It still blocks, and
  saving the exercise drops it.
- **Editing a linked exercise for another reason** drops the link without a word, as it does today
  for a group that doesn't exist.
- **Name used twice.** If a damaged `Peito` is repaired after a new one was added, both stay. Its
  exercises show it again.
- **Damaged while its row is open.** The section's item replaces the row, and an open rename, its
  typed text or an open dialog go with it. Focus falls to the page, as when another window deletes
  the group today. If this window hasn't seen the damage, `Delete` still deletes it, as today.
- **A default group is damaged.** It is treated like any other (ADR 0011).
- **Name with markup** (`<b>Peito</b>`) shows as plain text, also in the dialog.
- **A valid group named `Unreadable muscle group`** is an ordinary row.
- **Muscle groups fail to load.** Each screen shows its existing failure message, and no section.

## Open questions / assumptions
Settled with the earlier slices, not reopened: any key type can be deleted; only safe details are
shown; nothing is deleted without confirmation; the schema decides what is readable.

Answered at the Herald Checkpoint on 2026-12-24: the recommended answer to all six.
1. **Delete only, even when just the name is damaged?** *Recommended: yes*, as for exercises and
   workouts. The cost is higher here: `Rename` can repair a name today and keep every link, while
   delete only means choosing the group again on each exercise. *Alternative:* a `Rename` in the
   item when only the name is damaged, as its own later slice, because it doesn't fit this pass.
2. **Do linked exercises block the delete?** *Recommended: yes*, the approved policy. The user has
   to open those exercises anyway to choose the new group, and the message is the only place that
   still lists them. *Alternative:* delete after a confirmation that says how many exercises lose
   the group, which is quicker but loses that list.
3. **Add the line that says how to remove the link?** *Recommended: yes*, because those exercises
   don't show the group. *Alternative:* only the existing message.
4. **Say on `/progress` that groups were left out?** *Recommended: yes*, or a group's figures vanish
   without a reason. *Alternative:* no line.
5. **Leave `/exercises` and the exercise forms without a mark for an unreadable group?**
   *Recommended: yes*: they treat it like a missing one, and the settings screen explains it.
   *Alternative:* an `Unreadable muscle group` badge, a later slice, because the form can't grow.
6. **Let focus fall to the page when a row is damaged while open?** *Recommended: yes*, the same as
   a delete from another window today. *Alternative:* move it to the section's heading.

Assumptions:
- The save of an exercise reuses `A chosen muscle group no longer exists.` for a damaged group. That
  isn't exact, but it is a rare race, and a new message would make `ExerciseForm.tsx` grow.
- **Size check: one Artificer pass**, at the limit: six criteria, one new `/lib` module, no new
  screen. The `/progress` line could ship alone, but without it the figures would drop silently.
- The change that ships this sets row 37 of `docs/conformance.md` to `done`, and note 37 says so.
