# Feature Brief: data-import

> Status: approved by the developer at the Herald Checkpoint, 2026-12-24.

Written by Herald (Feature Brief Mode). Backlog entry: `docs/feature-backlog.md`, **data-import**.
Second of three slices of the former `data-export-import`; the developer approved the split on
2026-12-24.

## Title
Import: the Backup section in Settings replaces all data with a backup file, after a confirmation,
completely or not at all.

## Context
This is the import half of the Quest Brief's "Keep" capability. It completes criterion 4 (the
round trip) and the import part of criterion 10 (a malformed file is refused with a message).

**What exists today** (read in the code on 2026-12-24; nothing was run):
- `validateBackup` (`lib/backup`) checks any parsed JSON and returns the typed content, or
  `not-a-backup`, `newer-version` or `damaged` with `issuePaths`. That list has no limit.
- It already refuses offset timestamps, an `id` twice in one store and any damaged record. It
  accepts repeated names, links to missing records, and extra fields, which it drops.
- The `creating` hook fills `createdAt` and `updatedAt` only when absent; the `updating` hook always
  overwrites `updatedAt` (`lib/db/storvaDatabase.ts`).
- `ConfirmDialog` takes optional `details` that scroll, and starts focus on `Cancel`.
- An old workout in progress is ended by `expireWorkoutSession` when the app opens, returns to the
  foreground, or shows Home or `/session`. It handles one session per check.
- `/session` follows the database live and keys its screen, rest timer included, by session `id`.
- `updateWorkout` allows an unchanged repeated name. `updateExercise` refuses it.

Modules it likely touches (`docs/codemap.md`):
- `lib/backup/`: reading the text, limiting the path list, the confirmation's and messages' text;
- `lib/db/`: one read of the current counts, one write that replaces the four stores;
- `lib/platform/`: reading a chosen file as text (jsdom's `Blob` has no `text()`);
- `hooks/`: the import flow;
- `components/`: a new component for the import part, rendered by `BackupSection`.

**Size limits.** `BackupSection` is near the 50-line function limit, so the import part is its own
component. `ConfirmDialog.tsx` is in `eslint-suppressions.json` and needs no change. No new shared
style is needed in `styles/controls.ts`. `docs/codemap.md` and `docs/architecture.md` are full:
shorten existing rows to make room.

No store, Dexie version, file format, route or dependency changes.

## Scope
1. **Import in the Backup section**, after the export part and its messages: the text `Import
   replaces everything on this device with a backup file. It can't be undone, so export first if you
   want to keep what is here.` and an `Import` button without an icon.
   - It opens the system file picker for one file, with no file type filter: Android may grey out a
     backup that another app saved with a different type. The content decides.
   - Closing the picker without a file changes nothing. The same file can be chosen again.
   - While a file is checked or imported, the button is `aria-disabled` and keeps focus, and further
     taps do nothing. Each chosen file clears the previous import message.
   - `Export` and `Import` exclude each other (added after Warden's first pass; approved by the
     developer, 2026-12-24). While one is working or has its dialog open, the other is
     `aria-disabled` and taps on it do nothing, so the two dialogs never open together.
2. **Checks**, in this order. The first that fails shows its message as `role="alert"`, and nothing
   is written. Every message ends with ` Your data hasn't changed.`

   | Problem | Message |
   | --- | --- |
   | Over 50 MB (52,428,800 bytes); not read | `This file is too big. The limit is 50 MB.` |
   | The file can't be read | `Couldn't read this file. Choose it again.` |
   | Not JSON, or `not-a-backup` | `This file isn't a storva backup, or it is incomplete.` |
   | `newer-version` | `This backup was made by a newer version of storva. Update storva first.` |
   | `damaged` | `This backup is damaged and can't be imported.` |

   When damaged records are known, the last one adds `Damaged: <types>.`, from `Exercises`,
   `Workouts`, `Training sessions`, `Muscle groups`, in that order, separated by `, `.
3. **Path list limit**, in `validateBackup`, so the export's log gets it too: at most five paths for
   each of the four record lists and five for everything else, so at most 25. Each damaged type
   keeps at least one path. The result's shape doesn't change.
4. **Confirmation**, on `ConfirmDialog`, focus on `Cancel`, buttons `Replace all data` (tone
   `danger`) and `Cancel`.
   - Message: `Replace all data on this device with this backup? This can't be undone.`
   - `Backup made on 24 Dec 2026, 22:30.`, from `exportedAt` in device-local time.
   - Four lines, `<type>: <n> now, <n> in the backup`, in the order of item 2. "Now" counts every
     stored record, unreadable ones included, read when the file has passed its checks.
   - Only when it applies, in this order:
     - no exercises, workouts or training sessions in the file: `This backup has no exercises,
       workouts or training sessions.`
     - a workout in progress on the device, readable or not: `The workout in progress on this device
       will be lost, or go back to how it was in the backup.`
     - a workout in progress in the file from an earlier local day (`isSessionExpired`): `A workout
       in progress in the backup is from an earlier day. storva will finish it, or discard it if no
       set is done.`
   - `Cancel` and Escape import nothing, show no message and return focus to `Import`.
5. **Replacing.** `Replace all data` closes the dialog and, in **one `rw` transaction over exactly
   the four data stores**, clears all four and then adds the file's records.
   - It writes the content the dialog described; the file isn't read again.
   - Records are added, never updated, so `id`, `createdAt` and `updatedAt` are the file's.
   - Every old record goes, including unreadable ones under any key type.
   - `meta` is not in the transaction. `lastExportAt`, the storage state and an undismissed expiry
     notice stay.
   - Nothing is seeded: a file without muscle groups leaves none.
   - A file's workouts in progress stay in progress. The import doesn't run the expiry check.
6. **Result.**
   - Success, only after the transaction has completed: `Backup imported. Exercises: 2. Workouts: 2.
     Training sessions: 2. Muscle groups: 1.`, in a polite live region that is there from the start.
   - Failure of the count or the transaction: `Couldn't import the backup. Try again. Your data
     hasn't changed.`, as `role="alert"`.
   - Focus is on `Import` in both cases.
7. **Log.** A refused file logs one `warn` with the reason and the limited paths; a failure logs one
   `error` with the error name. Never stored values, file content or the file name.

**What happens to the data when something goes wrong**

| Event | Data afterwards |
| --- | --- |
| A refused file, `Cancel`, or leaving `/settings` before confirming | Unchanged |
| Storage full, a failed write, or a closed database during the import | Unchanged; message |
| The tab or app closes during the import | All old or all new, never a mix; no message |
| Leaving `/settings` after confirming | The import finishes; its message is not shown |
| Another window is writing | The import waits for it, then replaces its result too |

**Other open windows.** They are not locked, and their screens update by themselves. For `/session`
open in another window:
- **The backup has no workout in progress:** the screen says `No workout in progress.` (or shows an
  undismissed expiry notice), plus `Your last change wasn't saved.` if a value was being typed. The
  rest timer stops without a beep.
- **The backup has the same workout in progress:** the screen shows the backup's sets. A running
  rest timer keeps going and beeps. A value being typed stays, and can be saved over the backup's.
- **The backup has a different one in progress:** the screen switches to it, without a timer.

In the window that imports, `/session` is not open, so no timer runs there.

**Documents changed with the code** (Artificer; Herald doesn't edit these files):
- `docs/adr/0008-…`: a dated amendment with the 50 MB limit, what a file may contain (repeated names
  and missing links yes, offset timestamps and repeated `id`s no), and the import as built.
- `docs/architecture.md`: "Not built yet" (3), 4.5 and its `[REVISIT: data-import]`, and section 10.
- `docs/codemap.md`: a `data-import` row and the file counts.

## Out of scope
- **`data-export`** owns the file format, the export and its dialog. This feature only limits the
  validator's path list.
- **`export-reminder`** owns the reminder on Home, including what it says right after an import.
- **`database-close-handling`** owns telling the user that the browser closed the database.
- **`focus-on-unavailable-controls`** owns other buttons that lose focus when disabled.
- Merging, importing part of a file, undo, and an automatic backup before importing.
- Repairing a damaged file, importing only its good records, or converting offset timestamps.
- Format migrations: only version 1 exists. The first one comes with version 2.
- Locking or warning other windows. Opening a file from Android's share menu or by drag and drop.

## Acceptance criteria
Criteria 1 to 5 and the first part of 6 are automated. "The file" is the one that
`testing/backupFixtures.ts` describes: 2 exercises, 2 workouts, 2 training sessions (one in
progress) and 1 muscle group. "Unchanged" means all five stores, `meta` included, are equal to
before.

1. **Files refused.** Each shows exactly its message from scope item 2 as an alert, opens no dialog,
   leaves the database unchanged and logs one `warn` without any value from the file:
   - 52,428,801 bytes, without reading the content; exactly 52,428,800 bytes passes this check;
   - a read that fails; an empty file, `not json`, the file cut in half, and `{}`;
   - `schemaVersion` `2`;
   - a `createdAt` ending in `+02:00`, a bad `archivedAt`, and an `id` twice in one store, each
     naming its type; a bad exercise and a bad session together say `Damaged: Exercises, Training
     sessions.`; a missing `exportedAt` names no type.

   A file with 1,000 bad exercises and one bad workout logs five exercise paths and the workout's,
   and its message names both types.
2. **Confirmation.** With a device holding 11 seeded groups, 3 exercises (one unreadable), 1 workout
   and 1 session in progress, choosing the file opens the dialog with focus on `Cancel`, writes
   nothing, and shows, on a device in `America/Sao_Paulo`:
   - `Backup made on 24 Dec 2026, 22:30.` for `exportedAt` `2026-12-25T01:30:00.000Z`;
   - `Exercises: 3 now, 2 in the backup`, `Workouts: 1 now, 2 in the backup`, `Training sessions: 1
     now, 2 in the backup` and `Muscle groups: 11 now, 1 in the backup`;
   - the line about the device's workout in progress, and the one about the file's only when that
     workout started on an earlier local day. A file with only muscle groups shows the empty line.

   `Cancel`, Escape and a closed picker leave the database unchanged. The same file can then be
   chosen again.
3. **Round trip.** Exporting a database, importing that file into another one with different data
   (unreadable records under text, number and `Date` keys included) and confirming gives:
   - the four stores equal to the exported ones, `id`s, `createdAt`, `updatedAt`, `archivedAt` and
     `finishedBy` included, with nothing left from before;
   - `meta` as it was, with its own `lastExportAt` and expiry notice, and no network request;
   - the success message with the file's counts, and focus on `Import`;
   - with four empty arrays in the file, four empty stores and no seeded groups;
   - a repeated exercise name, a link to a missing exercise and an unknown field are accepted; the
     unknown field is not stored.
4. **All or nothing.**
   - A clear that fails, and an add that fails with `QuotaExceededError` in the first or the last
     store written, or on the last record, leave the database unchanged, show the failure message
     and log one `error`. So does a closed database. Trying again after the cause is gone works.
   - The write is one `rw` transaction over the four stores: another connection reading them during
     the import gets all old or all new records.
   - Two quick taps on `Replace all data` make one import. While it runs, `Import` is
     `aria-disabled` and keeps focus.
   - Leaving `/settings` while the file is checked opens nothing and writes nothing. Leaving after
     confirming still completes the import.
5. **Workouts in progress and other windows.** With `/session` open on another connection to the
   same database, the three cases of "Other open windows" hold, each with a running rest timer.
   Also:
   - Home offers `Resume` for a workout in progress from the file that started today;
   - one from an earlier day is still in progress right after the import, and the next expiry check
     finishes it, or discards it when no set is done;
   - an edit to a workout that the import removed is refused, and creates no record.
6. **Settings, quality and device.**
   - The import part comes after `Export` in the `Backup` section, with the text of scope item 1.
     The live region has no `status` role and comes after the export's.
   - With damaged records on the device, tapping `Export` and choosing a file while the export still
     reads, or the other way round, opens only the first one's dialog. The other button is
     `aria-disabled` until the first ends, is cancelled or fails, and then works.
   - The section, each message and the open dialog pass `vitest-axe`. The button is at least
     `sizing.touchTarget` tall. The hidden file input can't be reached by keyboard or screen reader.
   - `eslint-suppressions.json` gets no new entry or higher count, and no listed file grows.
   - **Manual, on the developer's Android phone, before `/quest-ship`,** in the installed app in
     airplane mode:
     - a. `Import` opens the file picker, and a backup in Downloads can be chosen and imported;
     - b. the Quest Brief's criterion 4: export, copy the file off the phone and check that the copy
       opens, clear the site data (or use a second phone), open storva once online, turn on
       airplane mode, import, and compare exercises, workouts and history;
     - c. a file received through another app, such as a cloud drive, can also be chosen;
     - d. a screen reader reads the confirmation and announces the result.

### Changes to existing tests
None is authorised: no existing assertion needs to change. Helpers in `testing/` may gain functions
or options. Nearby tests that must stay as they are:
- `app/settings/page.test.tsx` 79-90: the storage warning is the only `status` on the page, so the
  success message is `aria-live="polite"` without that role;
- `components/BackupSection.test.tsx` 183-195: the export's live region is the section's first;
- `lib/backup/validateBackup.test.ts` and `serializeBackup.test.ts`: the results keep their shape;
- `components/ConfirmDialog.test.tsx` and `components/Icon.test.tsx`: no change to either component.

If another test fails, Artificer reports it instead of changing it.

## Edge cases
- **A backup from a new, unused storva** has only the default muscle groups. The empty line in the
  confirmation is there for this mistake.
- **A value changed by hand but still valid** is imported: the file has no checksum.
- **Repeated names.** Both records are imported. A repeated workout can still be edited; a repeated
  exercise needs a new name at its next edit, as `updateExercise` works today.
- **Links to records missing from the file** show as they do today for deleted records.
- **Several workouts in progress in the file.** All are restored. The app uses the first, and shows
  the next when it ends. Old ones are ended one per expiry check.
- **Finishing an old workout in progress** can raise its exercises' defaults, so they may then
  differ from the backup.
- **A value typed in an edit form in another window** before the import can be saved over the
  imported record with the same `id`. Known limitation, see question 4.
- **Data changes while the confirmation is open.** The "now" counts may be old. Everything is
  replaced anyway.
- **An export during the import** holds all old or all new records.
- **Android closes the app while the picker is open** (low memory): nothing was imported.
- **The clock.** A backup date in the future shows as it is and is not refused.
- **Names with markup** in the file never show in the dialog, and show as plain text elsewhere.
- **The database isn't ready** (only in tests): `Import` is `aria-disabled`.

## Open questions / assumptions
The developer approved every recommended answer (2026-12-24). Most important first.

1. **Refuse the whole file if any record is damaged?** *Recommended: yes*, naming the type. storva
   checks its own exports, so this means the file was changed or cut. *Alternative:* import the good
   records, which leaves data out of a restore.
2. **A workout in progress on the device: allow the import and warn?** *Recommended: yes*.
   *Alternative:* block until it is finished or discarded, which also blocks when it can't be read.
3. **A workout in progress in the file: restore it as it is?** *Recommended: yes*, with a warning
   when it is from an earlier day, because storva will then end it. *Alternative:* leave it out,
   which loses its sets.
4. **Leave other open windows unlocked?** *Recommended: yes*: one person on one phone rarely has
   two. *Alternative:* reload them after an import, which needs messages between windows.
5. **Accept a backup with no exercises, workouts or training sessions?** *Recommended: yes*, with a
   line in the confirmation. *Alternative:* refuse it, which also refuses a valid export.
6. **Drop unknown fields without saying so?** *Recommended: yes*, unlike the backlog's proposal:
   any new field raises `schemaVersion`, so only a file edited by hand has one, and the export drops
   them silently too. *Alternative:* a line in the dialog, which needs a second check of every
   record.
7. **No file type filter in the picker?** *Recommended: yes*, so a backup is never greyed out. The
   picker may then also offer photos or the camera. *Alternative:* filter by JSON; decide after
   manual checks a and c.
8. **Limit of 50 MB?** *Recommended: yes*. A year of training is roughly 1 MB (an estimate, not
   measured). *Alternative:* 20 MB, to refuse a wrong file sooner.
9. **Refuse offset timestamps instead of converting them?** *Recommended: yes*: storva only writes
   `Z`, and the validator already refuses them. *Alternative:* convert, for files edited by hand.

Assumptions:
- **Size check: one Artificer pass**, at the limit: six criteria, no new `/lib` module, no new
  screen, and no part that is useful alone.
- "All old or all new" when the app closes rests on IndexedDB's transactions. The tests cover failed
  writes, not a killed browser.
- `data-export` question 9 stands: both slices ship in the same `/quest-ship`.
- Not verified: that the file picker works in the installed Android app in airplane mode, and how
  Android treats a picker without a filter.
