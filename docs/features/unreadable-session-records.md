# Feature Brief: unreadable-session-records

> Status: approved at the Herald Checkpoint on 2026-12-24, with all six recommended answers.

Written by Herald (Feature Brief Mode). Backlog entry: `docs/feature-backlog.md`,
**unreadable-session-records**, the last slice of `malformed-record-handling`.

## Title
Unreadable workouts in history: a session record with an unknown status is listed as `Unreadable
workout`, and every unreadable workout in history can be deleted, whatever its key.

## Context
The Quest Brief's "Review" capability saves every session to history. Today a damaged session record
can be stored and shown nowhere, or shown with no way to remove it.

**What exists today** (read in the code on 2026-12-24 at 44eb452; nothing was run or reproduced).
"Unknown status" means a `status` that is missing, `null`, an object, or any value other than
exactly `in-progress` or `finished`.

| Where | Unknown status, today | Key that isn't text, today |
| --- | --- | --- |
| `/history`: `listHistoryEntries.ts` | Left out (`isFinishedRecord`) | Listed, no link or Delete |
| Page count of `/history` | Not counted | Counted as one entry |
| `/history/entry?id=`: `getHistoryEntry.ts` | `This workout isn't in your history.` | No address |
| `deleteHistoryEntry.ts` | Refused as not found | Takes text keys only |
| `/progress`: `readTrainingFrequencyInputs.ts` | Not counted, not noted | Noted if finished |
| Home, `/session`, `Start`, expiry | Not a session in progress | Discard works for any key |
| Finish, edit, discard of a session | Refused as not in progress | Never readable |
| Deleting an exercise or a workout | Doesn't block | Blocks only if in progress |

- **No reader misses a record because of an index.** `status` has no index. Every reader of
  `status` goes through the whole store in primary-key order, so a missing or invalid `status` can't
  hide a record. The `startedAt` index, which would skip a record without a valid one, isn't used.
- The one index in use is `exerciseIds`, for deleting an exercise. A session in progress with
  damaged `exerciseIds` doesn't block that delete. Existing tests assert it
  (`lib/db/sessionContracts.test.ts` 154-170).
- **Two text keys can't be opened either.** An empty key gives `?id=`, which reads as no `id`. A
  key with half of a surrogate pair makes `encodeURIComponent` throw while `/history` renders, and
  `app/` has no `error.tsx`, so the whole screen would break.

Modules it likely touches (`docs/codemap.md`, `workout-history`, `history-pagination` and
`progress-dashboard` rows):
- `lib/domain/{historyEntry,formatHistoryEntry}.ts`;
- `lib/db/{list,get,delete}HistoryEntr*.ts`, `readTrainingFrequencyInputs.ts`,
  `logUnreadableRecord.ts`;
- `hooks/{useHistoryEntryDelete,useHistoryDeletedNotice}.ts`;
- `components/{HistoryList,HistoryEntriesPage,HistoryListItem,HistoryEntryScreen}.tsx`,
  `components/{UnreadableHistoryItem,UnreadableHistoryDetail}.tsx`,
  `components/{DeleteHistoryEntrySection,HistoryDeletedNotice}.tsx`.

**Size limits.** None of these files is in `eslint-suppressions.json`, and none may be added. New
tests go in new files. `styles/controls.ts` is near 300 lines and no new shared style is needed.
`docs/codemap.md` (150 lines) and `docs/architecture.md` (300) are full: edit them in place.

No schema, store, index, Dexie version or route changes, and no new module in `/lib`.

## Scope
1. **Every session record has one place.** A record whose `status` is exactly `in-progress` belongs
   to Home and `/session`, as today. Every other record belongs to history. It is a readable entry
   if it passes `finishedSessionSchema`, and an unreadable one if not. That is the existing rule;
   there is no second one. An unknown status always fails it.
2. **Unknown status in history.** Such a record is listed as `Unreadable workout`, with the
   existing safe details: the name and the start, each only if valid. Its place is the existing one:
   by `startedAt` if valid, otherwise last. It counts as one entry for the pages, and history is
   then not empty. The list and the detail show this text instead of the existing one:
   `storva can't tell if this workout was finished, so its sets can't be shown. Nothing has been
   deleted.`

   A record with status `finished` keeps `storva can't read this finished workout, so its sets can't
   be shown. Nothing has been deleted.`
3. **Two ways to delete, by key.**
   - **The address can carry the key** (text, not empty, with no broken surrogate pair): as today,
     `Unreadable workout` links to the detail, which has `Delete from history`. This now includes
     an unknown status. The row has no Delete.
   - **Any other key**: the row has no link and gets its own `Delete from history` button, with the
     existing delete icon. No address is invented for such a key.
4. **Delete in the row.**
   - Accessible name: `Delete from history, workout that can't be read`, plus `, <i> of <n>` when
     more than one row on the page shown has this button.
   - It opens `ConfirmDialog`, focus on `Cancel`, with `Delete` / `Cancel` and the text `Delete the
     unreadable workout (<details>) from your history? Its sets will be lost and can't be recovered.
     Exercise defaults stay as they are.` `<details>` is what the row shows: `Leg day, 30 Nov 2026,
     18:05`, or only one of the two. With neither, the parentheses go too.
   - `Delete` uses the stored key, never converted to text. One transaction over
     `workout_sessions` reads the record again, and deletes it only if it exists and is not
     `in-progress`. Only that record is deleted.
   - A failure keeps the record, closes the dialog and shows `Couldn't delete the workout. Try
     again.` in the row (`role="alert"`). It logs the existing `Deleting a history entry failed`,
     with the error name only.
5. **After a delete in the row.** The user stays on `/history`, at the same address. One line above
   the list (`role="status"`) takes focus, on every delete and not only the first:

   | What happened | Line |
   | --- | --- |
   | This window deleted it | `Deleted from history.` |
   | It was already gone, or is `in-progress` now | `This workout isn't in your history.` |

   The second line also shows if that change arrives while the dialog is open: the dialog closes.
   Cancel, Escape and a failure return focus to the row's button. The line stays until the next
   delete or until the user leaves `/history`.
6. **A workout that became readable is kept.** On the detail, when `Delete` is confirmed for an
   entry that was unreadable when the dialog opened and can be read by now, nothing is deleted. The
   dialog closes, the sets show, and focus is on `Delete from history`. If the repair arrives while
   the dialog is open, the dialog closes the same way. The user can then delete it knowingly. In a
   row this can't happen: a readable record needs a UUID as key.
7. **`/progress`.** `Unreadable workout records skipped: <n>.` counts every unreadable history
   entry, so an unknown status now counts:
   - formula: records that are not `in-progress` and fail `finishedSessionSchema`;
   - no time window, whatever their dates; a whole number; at 0 there is no line, as today;
   - no other figure changes, because an unreadable record is in none of them.
8. **What an unknown status still doesn't do.** It is not a workout in progress. It doesn't block
   `Start`, deleting an exercise or a workout, or the update banner, and the expiry check never
   finishes or deletes it. Nothing repairs it automatically.
9. **Log.** The list, the detail and `/progress` log one `warn` per record with an unknown status,
   `Workout with an unknown status can't be read`, with `{ issuePaths }` only. It is at most
   once per key per app run, shared by the three. No status value, name or key is logged.
   `Finished workout can't be read` stays for `finished`.

**Shared data.** `workout-session` owns the `workout_sessions` record and its ranges.
`workout-history` owns its deletion policy: one entry at a time, after confirmation, never blocked,
with no change to exercises, workouts or `meta`. Both apply here, unchanged. `data-export-import`
also writes these records.

**How this differs from the workout and exercise slices:**
- no `Unreadable ...` section on top: history keeps its order by date and its pages;
- no block by a workout in progress, because a history entry is not one;
- the focus after a row delete goes to a status line, as history already does.

## Out of scope
- **`unreadable-muscle-group-records`** owns damaged `muscle_groups` records.
- **`data-export-import`** owns refusing damaged records on import.
- **`focus-on-unavailable-controls`** owns focus on a button that becomes `disabled`.
- **`database-close-handling`** owns a database closed by the browser.
- Home's and `/session`'s sections for an unreadable session in progress (`workout-session` scope
  item 9a). They already discard by any key type.
- Damaged `exerciseIds` in a session in progress: deleting an exercise stays as tested today.
- Repairing a record, for example setting its status to `finished`; showing its raw data or sets;
  deleting several at once; undo; a Delete in rows that have a detail page.

## Acceptance criteria
Fixture: `Push day` is a readable finished session, started 30 Nov 2026, 18:05 local. `Leg day` is
the same, started 1 Dec 2026, 18:00, with the damage named. Damaged records are written straight to
IndexedDB, past the schemas; the app itself never writes one.

1. **Unknown status in the list. This changes `workout-history`'s "Status neither value" Edge case,
   which left such a record out.** With `Push day` stored:
   - `Leg day` with `status` missing, `null`, `{}`, `5`, `""`, `"paused"` or `"Finished"` (one case
     each) shows above it as `Unreadable workout`, `Leg day`, `1 Dec 2026, 18:00` and `storva can't
     tell if this workout was finished, so its sets can't be shown. Nothing has been deleted.`;
   - with `status: "finished"` and `reps: 0` in a set, `Leg day` keeps the existing text;
   - with `status: "in-progress"`, readable or not, it is not in history;
   - `{ id: "odd" }` alone in the store shows as `Unreadable workout` with the new text and no
     details, and not `No finished workouts yet.`;
   - 20 readable sessions and `{ id: "odd" }` give `Page 1 of 2`, with that item alone on page 2.
2. **Detail and its delete, unknown status.** For `Leg day` with `status: "paused"` under the key
   `leg-day`:
   - the row links to `/history/entry?id=leg-day`, named `Unreadable workout, Leg day, 1 Dec 2026,
     18:00`, and has no Delete button;
   - that address shows the texts of criterion 1, `Delete from history` and no sets;
   - `Delete from history`, then `Delete`, removes that record only and goes to `/history`, with
     `Deleted from history.` focused;
   - if its status became `in-progress` before `Delete`, nothing is deleted and `This workout isn't
     in your history.` shows.
3. **Became readable on the detail. This changes `workout-history` scope item 9 for unreadable
   entries only.** With the dialog open for an unreadable `Leg day`, with unknown status or with
   `reps: 0`:
   - when another window repaired it and this one has not seen it yet, `Delete` deletes nothing and
     does not leave the screen. The dialog closes, the sets show and focus is on `Delete from
     history`;
   - when the repair reaches this window first, the dialog closes with the same result;
   - pressing `Delete from history` and `Delete` again then deletes it.
4. **Delete in the row. This changes `workout-history` scope item 6 and criterion 21, where a key
   that isn't text had no action.**
   - A `Leg day` with `reps: 0` under the key `42` has no link and one button, named `Delete from
     history, workout that can't be read`. `{ id: 43, status: "finished" }` stored as well gives
     two buttons, ending in `, 1 of 2` and `, 2 of 2`.
   - The first opens `Delete the unreadable workout (Leg day, 1 Dec 2026, 18:00) from your history?
     Its sets will be lost and can't be recovered. Exercise defaults stay as they are.` The second
     starts with `Delete the unreadable workout from your history?`
   - `Cancel` and Escape delete nothing and return focus to the button.
   - Two quick taps on `Delete` make one delete. With damaged records under `5` and `"5"`, deleting
     the row of `5` leaves `"5"`. A date, an array, a binary key, `""` and `"\ud800"` work too, with
     a finished and with an unknown status, and `/history` renders with each.
   - Exercises, workouts, `meta` and every other session are unchanged.
   - `?id=42` shows `This workout isn't in your history.` when only the number `42` is stored.
5. **After a row delete, and two windows.** From criterion 4:
   - after `Delete`, the row is gone, the address is the same and `Deleted from history.` has focus.
     Deleting the other row focuses it again, and with nothing left `No finished workouts yet.`
     shows below it;
   - if another window deleted the record, whether or not this window has seen it, or set it to
     `in-progress`, no other record is deleted, the dialog closes and `This workout isn't in your
     history.` has focus;
   - if the delete fails, the record stays, `Couldn't delete the workout. Try again.` shows in the
     row and focus is on its button. One `error` is logged, with no key or name;
   - on `?page=2` with the deleted row alone, page 1 shows with `Deleted from history.` focused and
     `That page doesn't exist, so page 1, the last one, is shown.`
6. **`/progress`, other screens, log, existing tests and quality.**
   - **This changes `progress-dashboard`'s "Out of scope", which did not note an unknown status.**
     Example: `Push day`; a `Leg day` with `reps: 0`; `{ id: "odd" }`; `{ id: 7, status: null }`;
     and an unreadable session with status `in-progress`. `/progress` shows `Unreadable workout
     records skipped: 3.` Its other figures are those of `Push day` alone. With only `{ id: "odd" }`
     stored it shows `No finished workouts yet.` and `Unreadable workout records skipped: 1.`
   - With a `Leg day` whose status is `"paused"`, its workout starts, and that workout and an
     exercise used only by that session can be deleted. An expiry check leaves the record as it is.
   - Opening `/history`, the detail and `/progress` in one app run with `Leg day` at `status:
     "paused"` logs one `warn`, `Workout with an unknown status can't be read`, with `issuePaths`
     `["status"]`, and neither `paused`, the name nor the key.
   - Only the test changes under "Changes to existing tests" are made.
   - The new states pass the existing `vitest-axe` check, also with the dialog open and with the
     failure message. The row's button is at least `sizing.touchTarget` tall, a long name wraps, and
     styles come from `styles/`. `eslint-suppressions.json` gets no new entry or higher count.

### Changes to existing tests
**Authorised by the developer at the Herald Checkpoint on 2026-12-24.** Line numbers as of
44eb452.
- **`lib/db/listHistoryEntries.test.ts` 114-118**, `leaves out a record whose status is neither
  in-progress nor finished (edge case: status neither value)`: the record is now listed (criterion
  1). It asserts one unreadable entry with the key `odd`, and the title says so.
- **`components/HistoryList.test.tsx` 248-261**, `puts an undated unreadable entry last, unlinked
  with a non-string key (criterion 21)`: the exact text of the item (257-259) now also has the
  button and its dialog (criterion 4). It asserts the two texts and the button instead. Two items,
  the undated one last, and no link stay asserted.
- **`components/HistoryListItem.test.tsx` 120-129**, `gives an undated, unlinked unreadable row no
  icon (edge case)`: the button has the delete icon (criterion 4). It asserts that the row has no
  `lucide-history` icon and that its button has the delete icon.

These stay as they are:
- `lib/domain/historyEntry.test.ts` 26-32 and 191-193 (`isFinishedRecord`): the function can still
  tell which text and log message apply. It just no longer decides what history lists;
- every exact result for a record with status `finished`, such as `historyEntry.test.ts` 53-64 and
  `listHistoryEntries.test.ts` 55-83. Whatever marks an unknown status is absent there;
- `lib/db/deleteHistoryEntry.test.ts`: an `in-progress` record is still `not-found`, and there is
  still one transaction over `workout_sessions`;
- `HistoryListItem.test.tsx` 89-118: a row with a link still has no icon and no Delete;
- the tests that make `db.workoutSessions` `filter`, `get` or `delete` fail.

No other existing assertion was found that must change, by reading the tests of history, `/progress`
and the session. If another test fails, Artificer reports it instead of changing it.

## Edge cases
- **Unknown, empty, missing or repeated `id`.** As today: `This workout isn't in your history.` for
  the first three; the first value counts when it is repeated.
- **`status` stored as `undefined`.** The same as missing.
- **Everything valid except the status.** Still unreadable, even with every set intact: storva
  doesn't guess that it was finished. The user sees the name and date before deleting.
- **The session open on `/session` gets an unknown status from another window.** As today, the
  screen says `No workout in progress.`, or that it was already finished or discarded if an action
  was refused. The record is now in history.
- **The status is repaired to `in-progress`** while its detail is open: `This workout isn't in your
  history.` It is on Home.
- **The row moves to another page** while its dialog is open, because a session was finished
  elsewhere. The dialog closes, nothing is deleted, neither line shows, and focus goes to the first
  entry's link.
- **`Newer workouts` or `Older workouts` to a page with no link**, only rows with a button: focus
  goes to the first of those buttons. Today it goes nowhere.
- **`Deleted from history.` with a page message.** `history-pagination` says they never appear
  together. After a row delete they can (criterion 5). Only the first takes focus.
- **Readable on the detail, then damaged** while the dialog is open: `Delete` still deletes it, as
  today. The user asked for that workout to go.
- **Unknown status and a workout in progress.** Each is in its own place. Deleting one never touches
  the other.
- **Name with markup** (`<b>Leg</b>`) shows as plain text, also in the dialog.
- **History fails to load.** The existing failure message, never `Unreadable workout`.

## Open questions / assumptions
Settled with the earlier slices, not reopened: repair means delete only; any key type can be
deleted; only safe details are shown; nothing is deleted without a confirmation.

Answered at the Herald Checkpoint on 2026-12-24: the recommended answer to all six.
1. **Approve the changes to the three existing tests listed above?** *Recommended: yes.* Each
   asserts what this entry asks to change. *Alternative:* none that keeps the feature.
2. **Where is Delete for an unreadable workout that has a detail page?** *Recommended:* only on that
   page, as `workout-history` decided (its question 24), so that the user opens a workout before
   deleting it. *Alternative:* a Delete in every unreadable row, which changes more tests.
3. **Which text shows for an unknown status?** *Recommended:* `storva can't tell if this workout was
   finished, so its sets can't be shown. Nothing has been deleted.` *Alternative:* the existing
   `storva can't read this finished workout, ...`, which may be untrue.
4. **Does `/progress` count these records as skipped?** *Recommended: yes*, so its number matches
   the `Unreadable workout` items in history. *Alternative:* leave them out, without a word.
5. **Keep a workout that became readable while the dialog was open?** *Recommended: yes*, as for
   exercises and workouts: its sets are training data the user hasn't seen. *Alternative:* delete
   it, as history does today.
6. **What shows after a delete in the row?** *Recommended:* stay on `/history` with `Deleted from
   history.` focused, the message the detail page's delete already ends on. *Alternative:* move
   focus to the next entry, with no message.

Assumptions:
- An unknown status doesn't block `Start` or any delete, as today. The app can't tell that such a
  workout is still running, and blocking would stop the user over a record that can't be resumed.
- **Size check: one Artificer pass.** Six criteria, no new `/lib` module, no new screen. The two
  halves, unknown status and other keys, could ship apart. They stay together because the approved
  split has them as one entry, they change the same files, and one record can have both problems.
- **After this feature nothing of `malformed-record-handling` is left.** In `docs/conformance.md`,
  row 2 can become `done` and note 2 say so, in the change that ships it. Row 37 (`muscle_groups`)
  stays open under `unreadable-muscle-group-records`, which was never a slice of it.
