# Feature Brief: export-reminder

> Status: approved by the developer at the Herald Checkpoint, 2026-12-24.

Written by Herald (Feature Brief Mode). Backlog entry: `docs/feature-backlog.md`,
**export-reminder**. Last of three slices of the former `data-export-import`; the developer approved
the split on 2026-12-24, and the defaults below at the Herald Checkpoint.

## Title
Export reminder: Home says when finished workouts haven't been backed up for a while.

## Context
This completes the Quest Brief's "Keep" capability: all data is on one phone, and only an export
protects it. ADR 0007 decided that the reminder exists and left its thresholds, wording and
whether it can be turned off to this Brief.

**What exists today** (read in the code on 2026-12-24; nothing was run):
- `saveLastExportAt` writes `meta.lastExportAt` when a download starts. Nothing reads it yet.
- `useAppShell().storagePersistence` is `null` until this launch's check has finished.
- When storage is not persistent, Home always shows a warning that links to `/settings#backup` and
  can't be dismissed.
- `SessionExpiryNoticeMessage` is a similar box on Home: it reads one `meta` entry live, and `OK`
  deletes it. If that fails, the box stays and an error is logged.
- An import never changes `meta`. It keeps each session's `finishedAt`.
- `workout_sessions` has an index on `startedAt`, none on `finishedAt` or `status`.

Modules it likely touches (`docs/codemap.md`): `lib/domain/` (the rule), `lib/db/` (one read, one
write), `hooks/` (the live state), `components/` (the box) and `app/page.tsx`.

**Size limits.** No new shared style is needed: `navLinkStyle`, `secondaryButtonStyle` and
`actionRowStyle` exist, and `styles/controls.ts` is near 300 counted lines.

No store, index, Dexie version, file format, route or dependency changes.

## Scope
1. **When it shows.** A pure function in `lib/domain` decides, from the current time and the values
   below. The reminder shows only when all four hold:
   - **Storage state known:** `storagePersistence` is not `null`.
   - **Something to back up:** a workout was finished after the last export, or was finished at all
     if there has never been an export.
   - **Long enough ago:** the last export is at least **14 days** old, or at least **3 days** when
     storage is not persistent. With no export ever, there is no wait.
   - **Not put off:** `Later` was not tapped in the last **3 days**.

   Days are 24 hours in milliseconds, not calendar days. A last export or `Later` time that is
   missing, malformed or **in the future** counts as never.
2. **Latest finished workout.** The readable finished session (`finishedSessionSchema`) with the
   latest `startedAt`; its `finishedAt` is compared. The read walks the `startedAt` index from the
   newest and stops at the first match. Sessions in progress, unreadable ones and ones with an
   unknown status are skipped, without logging: history already reports them.
3. **The box**, on Home between the storage warning and the expiry notice:
   - the text `You have workouts that haven't been backed up from this device.`;
   - the link `Go to Backup`, to `/settings#backup`, and the button `Later`;
   - `role="status"`, on `colors.surface` like the expiry notice, without an icon.

   It also shows while a workout is in progress, and together with the storage warning.
4. **`Later`** stores `{ key: "exportReminderDismissedAt", value: <ISO Z time of the tap> }` in
   `meta`. The box goes away, and focus moves to the first `h2` on Home, unless the user has moved
   it elsewhere while the save was pending (developer, Warden Checkpoint, 2026-12-24). If saving
   fails, the box and focus stay, one `error` is logged with the error name, and `Later` can be
   tapped again.
5. **Staying current.** The box follows the database live, also for changes made in another window,
   and is checked again when the app returns to the foreground.
   - The current time is taken after the data is read, so an export or a `Later` just saved is
     never "in the future".
   - A new check with the same result leaves the box in place: focus stays, and it isn't announced
     again.
6. **If the data can't be read,** the reminder doesn't show and the rest of Home works.
   `useLiveQuery` already logs the error.

**Data contract.** Only this feature writes `exportReminderDismissedAt`. It is device state: never
exported, and not changed by an import or an export.

**Documents changed with the code** (Artificer; Herald doesn't edit these files):
- `docs/adr/0007-…`: a dated amendment with the thresholds as decided, no wait when there has never
  been an export, `Later` for 3 days as an extra input of the function, no way to turn it off, times
  in the future, what "latest finished" means, and that the link goes to the Backup section. Its
  Status says the reminder is built. ADR 0008 needs no change.
- `docs/architecture.md` (299 of 300 lines): in 4.4, describe the reminder as built and remove the
  `[REVISIT: export-reminder]` paragraph, which frees the space needed. Also update "Not built yet"
  (3), `meta` (4.3), and move the reminder in section 10 from the list to "Resolved".
- `docs/codemap.md` (150 of 150 lines): a row of up to two lines, the file counts, and `/` under
  "Entry points". Shorten first: in `session-rest-read-only`, drop the replaced feature and the test
  helpers; in `workout-archive`, drop the list of styles.

## Out of scope
- **`data-export`** owns the export, `lastExportAt` and the Backup section. **`data-import`** owns
  the import, which stays as it is.
- The storage warning's text, link and rules (`pwa-offline-shell`).
- **`database-close-handling`** owns telling the user that the browser closed the database.
- Turning the reminder off, or choosing its thresholds.
- Reminding about changed exercises, workouts or muscle groups.
- Showing the last export date, exporting from Home, system notifications and automatic exports.
- Checking that the exported file still exists.

## Acceptance criteria
1. **The rule.** Unit tests of the pure function cover each row, at `2026-12-24T12:00:00.000Z`, with
   persistent storage and `Later` never tapped unless the row says otherwise:

   | Last export | Latest finished | Other | Shows |
   | --- | --- | --- | --- |
   | Never | None | | No |
   | Never | `2026-12-24T11:59:00.000Z` | | Yes |
   | Never | `2026-12-24T11:59:00.000Z` | Storage state `null` | No |
   | `2026-12-10T12:00:00.000Z` | `2026-12-10T12:00:00.001Z` | | Yes |
   | `2026-12-10T12:00:00.001Z` | `2026-12-23T18:00:00.000Z` | | No |
   | `2026-12-21T12:00:00.000Z` | `2026-12-23T18:00:00.000Z` | Not persistent | Yes |
   | `2026-12-21T12:00:00.001Z` | `2026-12-23T18:00:00.000Z` | Not persistent | No |
   | `2026-12-01T12:00:00.000Z` | `2026-12-01T12:00:00.000Z` | | No |
   | `"x"`, `5`, or `2026-12-25T12:00:00.000Z` | `2026-12-01T12:00:00.000Z` | | Yes |
   | Never | `2026-12-23T18:00:00.000Z` | `Later` at `2026-12-21T12:00:00.001Z` | No |
   | Never | `2026-12-23T18:00:00.000Z` | `Later` at `2026-12-21T12:00:00.000Z` | Yes |
   | Never | `2026-12-23T18:00:00.000Z` | `Later` is `"x"` or `2026-12-25T12:00:00.000Z` | Yes |
2. **The latest finished workout.** With a readable session finished on 20 Dec, and newer ones that
   are in progress, unreadable, and of status `"paused"`, the read returns the `finishedAt` of the
   one from 20 Dec and logs nothing. With only the newer ones, it returns none.
3. **The box on Home.** With persistent storage, no export and one finished workout, Home shows
   exactly the text, link and button of scope item 3, in one `role="status"` element after the
   storage warning's place and before the expiry notice. With storage not persistent, both the
   warning and the reminder show, the warning first and unchanged. With a workout in progress, the
   reminder and `Resume` both show.
4. **`Later`.** Tapping it stores the time of the tap, removes the box and puts focus on Home's
   first `h2`. The box stays away after reopening Home, and is back 3 days later. When saving fails,
   the box and focus stay, one `error` is logged, and a second tap works.
5. **Live.** Without reloading Home:
   - an export in another window removes the box, and so does deleting the only finished workout;
   - a first workout finished in another window makes it appear;
   - with the last export 13 days old and a newer workout, the box appears when the app returns to
     the foreground two days later;
   - returning to the foreground with the box already shown keeps the same element, and focus on
     `Later` if it was there.
6. **Quality.** Home with the reminder, with and without the storage warning, passes `vitest-axe`.
   The link and the button are at least `sizing.touchTarget` tall, and wrap on a narrow screen. The
   text and the link have a contrast of at least 4.5:1 on the box. When the read fails, Home shows
   no reminder, and its session area and navigation still work. `eslint-suppressions.json` gets no
   new entry or higher count.

### Changes to existing tests
None is authorised: no existing assertion needs to change. Nearby tests that must stay as they are:
- `components/HomeTitle.test.tsx` 119-131: Home's `h1` can't get a `tabindex`, so `Later` doesn't
  move focus there;
- `app/page.test.tsx` 205-268 and `components/PersistenceWarning.test.tsx`: the warning keeps its
  text and link, and has no button;
- `components/AppShell.test.tsx` 371-393: opening Home writes only `storagePersistence` to `meta`.

If another test fails, Artificer reports it instead of changing it.

## Edge cases
- **Right after an import on a new phone,** the box shows at once if the backup has finished
  workouts. The text is still true: nothing was backed up **from this device**. See question 3.
- **An import on a phone that has exported before** changes neither `lastExportAt` nor `Later`. The
  imported workouts count by their own `finishedAt`.
- **An export after `Later`** needs no reset: the next reminder is at least 3 days after that
  export, so the 3 days of `Later` are over by then.
- **The clock was ahead during the last export** and was corrected: the reminder shows until the
  next export, which stores a correct time.
- **A workout finished while the clock was ahead** stays newer than every export until that date.
  The box then returns 14 days after each export even without new workouts. Known limitation: it
  errs towards one backup too many.
- **A workout exported while in progress and finished later** counts as not backed up.
- **An export whose download was cancelled** counts as an export, as decided in `data-export`.
- **The app stays open in the foreground for days:** there is no timer; the next change to the data,
  visit to Home or return to the foreground updates the box.
- **The storage check never answers:** neither the warning nor the reminder shows in that launch.
- **The box goes away because of another window** while it has focus: focus is not moved, as with
  the other sections of Home.
- **The update banner is also on screen:** each `Later` is in its own box, after its own text.

## Open questions / assumptions
Most important first. The Brief is written on the recommended answers.

1. **When storage is not persistent, show the reminder as a second box under the warning?**
   *Recommended: yes*. The warning is always there and says nothing about new workouts; the reminder
   says that something is at risk now, and goes away after an export. Both links lead to the same
   place, which costs some space. On the developer's phone storage should be persistent, so this
   should be rare. *Alternatives:* no reminder in that case, which is simpler but silent where the
   risk is highest, and drops ADR 0007's stricter threshold; or one more sentence inside the
   warning, without `Later`.
2. **14 days, or 3 when storage is not persistent?** *Recommended: yes*, as ADR 0007 proposed.
   *Alternative:* 7 days for persistent storage, at most a week or so of workouts lost, with twice
   as many reminders.
3. **With no export ever, show it from the first finished workout, also right after an import on a
   new phone?** *Recommended: yes*, since no backup is known on this device, and `Later` puts it
   off. *Alternatives:* wait 14 days from the first workout, or record the import in `meta`, which
   changes ADR 0008.
4. **The text `You have workouts that haven't been backed up from this device.`?** *Recommended:
   yes*. It replaces the backlog's `You have workouts that aren't in a backup.`, which would be
   false right after an import.
5. **`Later` hides it for 3 days, and it can't be turned off?** *Recommended: yes*. An export hides
   it for longer than `Later` does. *Alternatives:* 7 days, or a switch in Settings, which adds a
   setting and can leave the data without any protection unnoticed.
6. **Show it during a workout in progress too?** *Recommended: yes*, as one rule fewer.
   *Alternative:* hide it until the workout ends.
7. **Remind only about finished workouts, not about edited exercises or workouts?** *Recommended:
   yes*, as in ADR 0007. *Alternative:* count any change, which needs a check of every store.

Assumptions:
- **Size check: one Artificer pass.** Six criteria, no new `/lib` module, no new screen.
- "Latest finished" goes by `startedAt`, to use the index. It differs from the latest `finishedAt`
  only if workouts overlapped, which takes an imported backup with several in progress or a clock
  change. *Set aside:* reading and checking every session each time Home opens.
- A failed `Later` shows no message, like the expiry notice's `OK`.
- `role="status"` follows the two other boxes on Home. How Android's screen reader announces it on
  load was not verified.
- Not verified: that Dexie's live query notices every change through this index read. Criterion 5
  covers it.
