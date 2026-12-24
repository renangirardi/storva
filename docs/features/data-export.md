# Feature Brief: data-export

> Status: approved by the developer at the Herald Checkpoint, 2026-12-24.

Written by Herald (Feature Brief Mode). Backlog entry: `docs/feature-backlog.md`, **data-export**.
First of three slices of the former `data-export-import`; the developer approved the split, starting
with the export, on 2026-12-24.

## Title
Export: a Backup section in Settings downloads all data as one JSON file, and says so when a damaged
record can't go into it.

## Context
This is the export half of the Quest Brief's "Keep" capability and step 7 of its criterion 2. It
also fixes the file format that `data-import` needs for criterion 4.

**What exists today** (read in the code on 2026-12-24; nothing was run):
- Nothing exports. `lib/backup` doesn't exist, and nothing in the app writes `lastExportAt`.
- Four stores hold user data: `exercises`, `workouts`, `workout_sessions` and `muscle_groups`
  (`lib/db/storvaDatabase.ts`). `meta` holds device state and is never exported.
- ADR 0008 fixes the envelope, but was written before `muscle_groups` and lists three stores.
- `classifyExerciseRecord` accepts a damaged `muscleGroupIds`, and `classifyWorkoutRecord` a damaged
  `archivedAt`. The full `exerciseSchema` and `workoutSchema` refuse both.
- Zod object schemas drop fields they don't know, and trim names.
- `ConfirmDialog` takes only a text message.
- The storage warning on Home links to `/settings` as `Open Settings`.

Modules it likely touches (`docs/codemap.md`):
- new `lib/backup/` (the format, building it, validating it, the file name);
- `lib/db/`: one read of the four stores, one write of `lastExportAt`;
- `lib/platform/`: one file download adapter;
- `hooks/`: the export flow, and the dialog effect moved out of `ConfirmDialog`;
- `components/`: a new Backup section and damaged-data details; `ConfirmDialog` and
  `PersistenceWarning` changed; `app/settings/page.tsx`.

**Size limits.**
- `ConfirmDialog.tsx` is in `eslint-suppressions.json` and may not grow. Move its open/close effect
  to a hook first; if the function then fits 50 lines, remove its suppression.
- `styles/controls.ts` is near 300 counted lines. No new shared style is needed: `listStyle`,
  `wrapTextStyle`, `sectionTitleStyle`, `secondaryButtonStyle` and `unavailableButtonStyle` exist.
- `docs/codemap.md` (150) and `docs/architecture.md` (300) are full. Shorten existing rows to make
  room for `lib/backup/` and this feature.

No store, Dexie version, route or dependency changes.

## Scope
1. **File format v1.** One JSON object:

   | Field | Value |
   | --- | --- |
   | `format` | `"storva-export"` |
   | `schemaVersion` | `1` |
   | `exportedAt` | ISO 8601 UTC `Z`, the time of item 3 |
   | `appVersion` | The text `/settings` shows, such as `0.1.0 (e2a96cc)` |
   | `data` | `exercises`, `workouts`, `workoutSessions`, `muscleGroups`: four arrays |

   All four arrays are required, even when empty. Records are in primary-key order and hold the
   fields of their domain schema, as the schema returns them. A field the schema doesn't know is not
   exported. `createdAt` and `updatedAt` are the stored ones.
2. **Validator**, pure, in `lib/backup`. It takes any parsed JSON value, never throws, and reports
   schema paths only, never stored values. `data-import` reuses it.
   - Valid: the envelope of item 1, every record passing its **full** domain schema
     (`exerciseSchema`, `workoutSchema`, `workoutSessionSchema`, `muscleGroupSchema`), and no `id`
     twice in one array. It returns the typed content.
   - Otherwise one of three: not a storva backup (wrong `format`), a newer version (`schemaVersion`
     is a whole number above 1), or damaged.
   - Names used twice and links to records that don't exist are valid, as in the live database.
3. **Reading.** `Export` takes the time, then reads the four stores in **one read transaction**, so
   the file never mixes two states. That time is `exportedAt`. Taking it before the read means a
   workout finished later is never mistaken for one in the backup.
4. **Damaged records.** Each record is checked against its full schema:
   - **Passes:** exported, including a session in progress.
   - **Fails only because of an exercise's `muscleGroupIds` or a workout's `archivedAt`:** exported
     without that field.
   - **Anything else,** including a bad `id` or timestamp or an unknown session `status`: left out.

   If any record falls in the last two groups, nothing downloads yet and the dialog of item 5 opens.
   Damaged records are never changed or deleted. Each one left out is logged with the existing
   `logUnreadableRecord` messages, at most once per app run.
5. **Dialog**, on `ConfirmDialog`, focus on `Cancel`, buttons `Export without them` (tone `primary`)
   and `Cancel`:
   - Message: `Some of your data is damaged and can't go into the backup as it is. Nothing will be
     deleted from this device.`
   - Under `Left out of the backup:`, one line per type that has any, in this order: `Exercises`,
     `Workouts`, `Training sessions`, `Muscle groups`. Each is `<type> (<count>): <items>`.
   - Under `Backed up without the damaged part:`, `Muscle groups of these exercises (<count>):
     <names>` and `Archived state of these workouts (<count>): <names>. They come back as active.`
   - A heading or line with nothing in it is not shown.
   - Items are separated by `, `. A name shows only if it passes its name rule, A-Z. Records without
     one are counted last: `<n> with no readable name`. Keys and other stored values never show.
   - A training session shows as `Push day (30 Nov 2026, 18:05)`, or with only the readable part,
     newest first, undated ones after. With neither part, it is counted as above.
   - The details scroll inside the dialog when long, so the buttons stay visible, and can be reached
     by keyboard. They are the dialog's description, so a screen reader reads them.

   `ConfirmDialog` gets this as optional content between message and buttons, for `data-import` too.
6. **After the dialog.** `Export without them` closes it and exports **what was read when `Export`
   was tapped**, so what was listed is exactly what is left out. `Cancel` and Escape export and
   record nothing.
7. **Download.** The content is turned into text, parsed back and checked with the validator. Only a
   valid file is offered, as an `application/json` Blob through a temporary object URL and a
   `download` link. No request leaves the device.
   - Name: `storva-backup-YYYY-MM-DD.json`, the date of `exportedAt` in **device-local time**, like
     every date the app shows.
   - The object URL is released once: 60 seconds after the download starts, also if the user has
     left the screen, or at once if starting it fails.
8. **`lastExportAt`.** Once the download has started, `meta` gets `{ key: "lastExportAt", value:
   <exportedAt> }`. Only this feature writes it.
9. **Backup section on `/settings`,** between `Muscle groups` and `Storage and offline`: the `h2`
   `Backup`, `Save all your data to a file on this device. Keep a copy somewhere else too.`, and an
   `Export` button without an icon. The section has the id `backup`.
   - While an export runs, the button is `aria-disabled` and keeps focus; further taps do nothing.
   - After the download starts: `Backup download started. Check that it is in your Downloads.`, in a
     polite live region that is there from the start.
   - On failure: `Couldn't export your data. Try again.`, as `role="alert"`.
   - Each new tap clears the previous message. Focus stays on, or returns to, `Export`.
10. **Home's storage warning** links to `/settings#backup` as `Go to Backup`. Its text is unchanged,
    and the same warning on `/settings` still has no link.

| Step that fails | Result |
| --- | --- |
| Reading, building, or checking the file | Failure message; no download; `lastExportAt` unchanged |
| Creating the URL or starting the download | The same, and the URL is released |
| Writing `lastExportAt` | Success message, since the file is on its way; the old value stays |

Each failure logs one `error` with the error name or schema paths only, never stored values.

**Shared contracts.** `data-import` relies on items 1, 2 and 5, and `export-reminder` on item 8. Any
field added to or changed in an exported record raises `schemaVersion`, so older code refuses the
file instead of dropping data.

**Documents changed with the code** (Artificer; Herald doesn't edit these files):
- `docs/adr/0008-…`: a dated amendment that adds the required `data.muscleGroups` and the fourth
  store to read and replace, and records that sessions in progress are exported and that the date in
  the file name is local. Its pointers to `data-export-import` get the new slugs.
- `docs/architecture.md`: `[REVISIT: data-export-import]` in 4.4 becomes `export-reminder`. In 4.5
  the session in progress is settled and the size limit goes to `data-import`. Section 10 follows.
  "Not built yet" (3, 4.3, 4.5, 9) is updated. ADR 0007's pointers become `export-reminder`.
- `docs/codemap.md`: a `lib/backup/` module row and a `data-export` row.

## Out of scope
- **`data-import`** owns choosing, checking and importing a file, its size limit, format migrations,
  and everything the user sees about an invalid file.
- **`export-reminder`** owns the Home reminder. This feature only writes the value it reads.
- **`database-close-handling`** owns a database closed by the browser.
- **`focus-on-unavailable-controls`** owns other buttons that lose focus when disabled.
- Repairing damaged records, or putting them in the file.
- Sharing the file, choosing its folder or name, encryption, compression, and automatic exports.
- Exporting part of the data, or in another format. Showing the last export date.

## Acceptance criteria
Damaged records are written straight to IndexedDB, past the schemas.

1. **File.** With the seeded groups, `Push day`, a finished and an in-progress session, and one
   archived workout, tapping `Export` at `2026-12-25T01:30:00.000Z` on a device in
   `America/Sao_Paulo` downloads one `application/json` file, `storva-backup-2026-12-24.json`:
   - it has exactly the fields of scope item 1, with `exportedAt` `"2026-12-25T01:30:00.000Z"`,
     nothing from `meta`, and every record equal to the stored one, timestamps included;
   - the validator accepts it, and `meta.lastExportAt` equals its `exportedAt`;
   - no network request is made, and no store other than `meta` changes;
   - an empty database, without muscle groups, gives a valid file with four empty arrays;
   - the read is one transaction over the four stores: an exercise and a workout added together by
     another window during the export are both in the file or both missing.
2. **Validator.** Starting from the file of criterion 1, unit tests cover each row. None throws.

   | Change | Result |
   | --- | --- |
   | None; a name used twice; a link to a missing exercise; an unknown extra field | Valid |
   | `null`, `[]`, `"x"`, `{}`, or another `format` | Not a storva backup |
   | `schemaVersion` `2` | Newer version |
   | `schemaVersion` `0`, `1.5`, `"1"` or missing | Damaged |
   | `data.muscleGroups` missing, or `exportedAt` with an offset | Damaged |
   | A bad `muscleGroupIds` or `archivedAt`, or `createdAt` ending in `+02:00` | Damaged |
   | The same `id` twice in one array | Damaged |
3. **Damaged data is listed first.** With `Bench press` and a nameless exercise under the key `5`
   (both without `measurement`), `Squat` with `muscleGroupIds: "x"`, `Leg day` with `archivedAt:
   "x"`, and a `Push day` session with `status: "paused"` started on 30 Nov 2026 at 18:05 local,
   `Export` downloads nothing and opens the dialog of scope item 5, focus on `Cancel`, with exactly:
   - `Left out of the backup:`, `Exercises (2): Bench press, 1 with no readable name` and
     `Training sessions (1): Push day (30 Nov 2026, 18:05)`;
   - `Backed up without the damaged part:`, `Muscle groups of these exercises (1): Squat` and
     `Archived state of these workouts (1): Leg day. They come back as active.`

   With only `Squat` damaged, only its heading and line show. Date, array and binary keys work too.
4. **After the dialog.** From criterion 3:
   - `Cancel` and Escape close it, download nothing, leave `lastExportAt` as it was and return focus
     to `Export`;
   - `Export without them` downloads a file the validator accepts. It has neither of the two
     exercises nor the session, has `Squat` without `muscleGroupIds` and `Leg day` without
     `archivedAt`, and all other records. Stored records are unchanged, and focus is on `Export`;
   - if another window adds, repairs or deletes records while the dialog is open, the file still
     holds what was read when `Export` was tapped, with that time as `exportedAt`.
5. **Repeated taps and failures.**
   - Two quick taps on `Export` make one read and one download or dialog; two on `Export without
     them` make one download. Meanwhile `Export` is `aria-disabled` and keeps focus. A later tap
     exports again.
   - Every row of the failure table holds, for a failed read, a file its own check refuses, a failed
     URL, a failed start and a failed `lastExportAt` write. Trying again after a failure works.
   - The URL is not released before 60 seconds, then exactly once, also after leaving the screen.
   - Leaving `/settings` before the download starts cancels it: no file, and nothing recorded.
6. **Settings, Home and quality. This changes `pwa-offline-shell`'s storage warning link and adds a
   heading to `/settings`** (see below).
   - `/settings` shows `Muscle groups`, `Backup`, `Storage and offline`, in that order. Home's
     warning links to `/settings#backup` as `Go to Backup`, and an element with that id exists.
   - The success text is in a live region that was there before the tap. The failure is an alert.
   - The section, both messages and the open dialog pass `vitest-axe`. Buttons are at least
     `sizing.touchTarget` tall, long names wrap, and `eslint-suppressions.json` gets no new entry or
     higher count, with no listed file longer than before.
   - **On the developer's phone,** in the installed app in airplane mode, `Export` puts the file in
     Downloads and it opens as JSON. This is a manual check before `/quest-ship`.

### Changes to existing tests
Authorised, and nothing else in them changes:
- `app/settings/muscleGroupsLink.test.tsx` 9-19: the list of `h2` headings gains `Backup` in the
  middle. The order of the other two and the link assertions stay.
- `components/PersistenceWarning.test.tsx` 47-59 and `app/page.test.tsx` 206-219: the link's name
  becomes `Go to Backup` and its address `/settings#backup`. That the warning shows its text and has
  no dismiss control stays.

Nearby tests that must stay as they are:
- `app/settings/page.test.tsx` 79-90: the warning is the only `status` on the page, so the live
  region is `aria-live="polite"` without that role, as in `RestTimerBar.tsx`;
- `components/ConfirmDialog.test.tsx`, all of it: the new content is optional;
- `components/Icon.test.tsx` 186-188: 22 icons, so this feature adds none;
- `components/StorageStatusSection.test.tsx` 76-80: the version text.

If another test fails, Artificer reports it instead of changing it.

## Edge cases
- **Links to a record left out.** They stay in the file and point to nothing, as the live database
  allows. After an import, the workout shows a missing exercise.
- **An exercise with both a bad `muscleGroupIds` and another fault** is left out, and listed once.
- **Everything is damaged.** `Export without them` still makes a valid file, with empty arrays.
- **Unknown extra fields.** They can hold values JSON can't, so they are dropped before the file is
  built and never make an export fail. See question 5.
- **A workout in progress** is exported as stored. A value typed but not saved yet in another window
  is not in the file.
- **Two exports on one day** have the same name. The browser decides how to tell them apart.
- **The clock changed.** `lastExportAt` is always the latest export's value, even if it is earlier.
- **Two windows export.** Each makes its own file, and the last write of `lastExportAt` stays.
- **The user refuses or cancels the download in the browser.** The app can't see it. See question 4.
- **A name with markup** (`<b>Squat</b>`) shows as plain text in the dialog.
- **The page opened directly at `/settings#backup`** works, but may not scroll to the section.
- **The database isn't ready** (only in tests): the section shows, with `Export` `aria-disabled`.

## Open questions / assumptions
Decided by the developer on 2026-12-24: "Split into three" (translated), starting with the export,
and question 1. The recommended answers below were all approved at the Herald Checkpoint the same
day.

1. **What should happen when some records are damaged? Resolved:** the developer chose "Warn and
   export without them" (translated): list them, then offer `Export without them` or `Cancel`. Set
   aside: blocking the export until they are deleted, and putting them in the file. A
   bad `muscleGroupIds` or `archivedAt` alone costs only that field.
2. **Data changes while the dialog is open: export what was read before it?** *Recommended: yes*, so
   the list and the file always match. *Alternative:* read again and ask again if the list changed.
3. **Export a workout in progress?** *Recommended: yes*, so nothing is missing. *Alternative:* leave
   it out and say so.
4. **Record `lastExportAt` when the download starts?** *Recommended: yes*, because the app can't see
   it finish; the message asks the user to check. *Alternative:* ask the user to confirm the file
   arrived, one more step every time.
5. **Drop fields this version doesn't know without saying so?** *Recommended: yes*. They only exist
   after going back to an older version of storva, or through DevTools, and stay on the device.
   *Alternative:* a line in the dialog, which needs a second check of every record.
6. **Use the local date in the file name?** *Recommended: yes*. The exact UTC time is in the file.
   *Alternative:* the UTC date, which is tomorrow's for an evening export in Brazil.
7. **Allow exporting an empty database?** *Recommended: yes*, as it needs no extra rule.
   *Alternative:* refuse with a message.
8. **Change Home's link to `Go to Backup`?** *Recommended: yes*: the warning asks for a backup.
   *Alternative:* keep `Open Settings` and change only where it leads.
9. **Ship this together with `data-import`?** *Recommended: yes*, in one `/quest-ship`, so no backup
   exists that the app can't restore. Once a real file is kept, format v1 can only change with a
   migration. *Alternative:* ship the export first, to have a copy of the data sooner.

Assumptions:
- **Size check: one Artificer pass**, at the limit: six criteria, one new `/lib` module, no new
  screen. If it runs over, scope item 10 is the part to move to its own entry.
- 60 seconds before releasing the URL, and cancelling when the user leaves the screen, are judgment
  calls: no Guild covers downloads.
- Not verified: that a download works in the installed app on Android in airplane mode.
