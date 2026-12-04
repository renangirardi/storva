# Feature Brief: workout-history

Written by Herald (Feature Brief Mode) during
`/quest-forge workout-history`. Backlog entry: `docs/feature-backlog.md`,
**workout-history**. Amended at Herald's Checkpoint with two changes
decided by the developer: a history entry can be deleted (Open question
10), and an entry finished with `Finish` shows how long the workout took
(Open question 6). Every other original open question (1-5, 7-9, 11-17)
was confirmed as recommended. Open questions 18-27 are new from the
amendment and still proposed defaults.

## Title
Workout history: a list of every finished workout, a detail view showing
what was actually done in it set by set and how long it took, and a way
to delete an entry.

## Context
This is the Quest Brief's "Review" capability (Scope) and the screen that
Quest Brief criterion 2, step 5 is checked on ("finish the workout and see
it in the history, set by set"). It is also where criteria 3 and 4 are
checked for history ("still present", "present again with the same
values").

**What already exists.** `workout-session` already *saves* every finished
session:
- `Finish workout` (and an expiry with at least one done set) turns the
  in-progress record into `status: "finished"` with `finishedAt` set, in
  the same transaction as the default write-back
  (`lib/db/finishSessionRecord.ts`, `workout-session` scope item 8).
- Every set is kept, done or not, with its `loadKg` and `reps` or its
  `durationSec`, plus `plannedSets`, `restSec` and the `exerciseName`,
  `measurementKind` and `workoutName` snapshots (`workout-session` scope
  item 1, Open question 12; ADR 0010).
- An expiry with no done set, or a `Discard`, deletes the record: those
  sessions never reach history (`workout-session` scope items 7 and 9).
- The records live in the `workout_sessions` table (Dexie `version(1)`,
  indexes `id, startedAt, *exerciseIds`), validated by
  `workoutSessionSchema` in `lib/domain/workoutSession.ts`.
- **A stored record cannot tell a `Finish` from an expiry today.** Both go
  through `finishSessionRecord`, which writes only `status` and
  `finishedAt`. The expiry notice in `meta` holds just the latest expiry's
  `workoutName` and `startedAt` and is removed when dismissed, so it
  cannot identify past expiries either.
- No screen reads finished records today. The post-finish `Workout saved.`
  summary is in memory only and is gone on reload.

**What this feature adds:** the `/history` list, the `/history/entry?id=`
detail (architecture section 3, "Not built yet"), a Home navigation link,
a link from the post-finish summary to the new entry, how a finished
record that fails the schema is shown, deleting an entry, and one new
optional stored field, `finishedBy`, so a duration is shown only for a
session ended with `Finish` (scope item 1).

Modules it likely touches (`docs/codemap.md`): new `app/history/page.tsx`
and `app/history/entry/page.tsx`, new components, read and delete
functions in `lib/db/`; `lib/domain/workoutSession.ts` (the `finishedBy`
field, may export a finished-only schema); `lib/db/finishSessionRecord.ts`,
`lib/db/finishWorkoutSession.ts` and `lib/db/expireWorkoutSession.ts`
(write `finishedBy`); the existing formatters `formatSessionDate.ts`,
`formatLoadKg.ts`, `formatReps.ts`, `formatSeconds.ts`,
`formatRestSeconds.ts`; `components/ConfirmDialog.tsx`; `app/page.tsx`
(`NAV_LINKS`); and `components/SessionScreen.tsx` (post-finish summary).

## Scope
Structural decisions come from `docs/architecture.md` sections 2.1, 3 and
4.3 and ADR 0010, and are not repeated here.

1. **Data contract.**
   - A **history entry** is a `workout_sessions` record with
     `status: "finished"`. Records with `status: "in-progress"` are never
     shown in history.
   - **Timestamps are UTC `Z` only.** `startedAt` and `finishedAt` are
     stored as `toISOString()` output; the schema (`z.iso.datetime()`)
     rejects an offset such as `+01:00`, and such a record is unreadable
     (scope item 6). This feature does not widen that.
     `data-export-import` must convert offset timestamps in an imported
     file to `Z` or reject the file.
   - A **readable** entry passes the session schema exactly as
     `workout-session` scope item 1 defines it, including its value ranges
     (load 0-500 kg in 0.25 steps, reps 1-100, duration 1 s-4 h, rest
     0-1800 s, 1-30 exercises, 1-20 sets each), plus the one optional
     field below. No range changes. `data-export-import` and
     `malformed-record-handling`, which also write or repair these
     records, are bound by the same schema.
   - **New field `finishedBy`** (this feature's only data change; owned by
     this feature, written by `workout-session`'s finish paths):
     - `finishedBy`: `"finish"` or `"expiry"`. Optional on a `"finished"`
       record; absent on an `"in-progress"` record (any value there fails
       the schema).
     - Written in the same update as `status` and `finishedAt`: `"finish"`
       by `Finish workout`, `"expiry"` by an automatic expiry. Never
       changed afterwards.
     *This changes `workout-session` scope item 1 (record shape) and scope
     items 8 and 9 (the finish steps also write `finishedBy`).* It is
     additive: no existing field changes meaning, and an existing test
     that checks the exact stored finished record may be updated only to
     expect `finishedBy` (criteria 24 and 25 justify that change).
   - **Records written before the field** (every finished record on the
     device today) have no `finishedBy`. They stay readable and are never
     backfilled, because nothing stored tells a `Finish` from an expiry (a
     guess from the dates is wrong for a session finished by hand after
     midnight, or after a clock change). They show **no duration**
     (Open question 18).
   - **No Dexie version bump.** `finishedBy` is not indexed, and Dexie's
     `stores()` lists only indexes, so `version(1)` is unchanged and there
     is no upgrade function and no data migration. **Rollback safety**
     (architecture 4.2, "Rollback safety"): older code parses records with
     a Zod object that drops unknown keys, so it reads a record carrying
     `finishedBy` normally (Artificer confirms this with a test against the
     current schema). Older code never rewrites a finished record, so the
     field survives a rollback; sessions finished *during* a rollback have
     no `finishedBy` and, after the next update, show no duration, which is
     correct. ADR 0004's newer-database check is unaffected because the
     Dexie version does not change.
   - History shows only the snapshots stored in the record. It never reads
     the `exercises` or `workouts` tables, so renaming or deleting an
     exercise or workout never changes what history shows.
   - History's only write is deleting a whole entry (scope item 9). It
     never edits a record.
   - **Deletion policy for finished records** (this feature owns their
     only view). A finished record is removed only by:
     - this feature's `Delete from history` (scope item 9), one entry at a
       time, after confirmation; or
     - a confirmed import (`data-export-import`), which replaces all of
       `workout_sessions`.
     Deleting an exercise or a workout still leaves them as they are
     (`exercise-management` criterion 17, `workout-management` scope item
     7, ADR 0010).
   - **Deleting an entry never touches exercise defaults.** The defaults
     that finishing moved up stay as they are: deleting is not an undo of
     the finish, and the defaults never go down (Quest Brief, "Learn from
     the last session"). The delete reads and writes only
     `workout_sessions`.
2. **Navigation.**
   - Home's `Main` navigation gets a `History` link to `/history`, placed
     after `Exercises` and before `Settings`, so the order becomes
     `Workouts`, `Exercises`, `History`, `Settings` (Open question 1).
   - `/history` has the shared `ScreenNav` with a `Home` link, like
     `/exercises`. `/history/entry` has `Home` and `Back to history`.
   - Page titles: `History | storva` and `Past workout | storva`.
3. **History list (`/history`).**
   - Heading `History` (`h1`).
   - While reading: the existing loading state (`Loading...`).
   - With no history entries: `No finished workouts yet.`
   - Otherwise a list (`<ul>`), one item per history entry, newest first
     by `startedAt`; entries with the same `startedAt` are ordered by `id`
     ascending (string comparison). storva only creates string ids; ties
     between non-string keys only keep a stable order (Open question 7).
     Each readable item shows:
     - the `workoutName` snapshot, as a link to `/history/entry?id=<id>`
       whose accessible name is `<workoutName>, <date and time>`, for
       example `Push day, 30 Nov 2026, 18:05`;
     - the start date and time, `30 Nov 2026, 18:05` (the existing
       `formatSessionDateTime`, device-local time, 24-hour clock);
     - a summary `<n> exercise(s) · <m> set(s) done`, for example
       `3 exercises · 9 sets done` or `1 exercise · 1 set done`. `n`
       counts every exercise entry, `m` every set with `done: true`
       (Open question 8). When the entry has a duration (scope item 4a),
       ` · took <duration>` is appended, for example
       `3 exercises · 9 sets done · took 52:30` (Open question 19).
   - Every finished session is listed. There is no paging, limit, search
     or filter (Open question 9).
   - The list is a live query: a session finished, expired, deleted or
     imported in another window appears or disappears without a reload.
4. **Entry detail (`/history/entry?id=<id>`).**
   - Heading `Past workout` (`h1`, static, so the page prerenders), then
     the `workoutName` snapshot in bold, `Started 30 Nov 2026, 18:05`
     (the existing `formatSessionStarted`), and the duration line of scope
     item 4a when there is one.
   - Then one section per exercise entry, in session order, each with the
     `exerciseName` snapshot as an `h2` and:
     - a line `<d> set(s) done · planned <p>`, for example
       `4 sets done · planned 3`, where `d` counts done sets and `p` is
       `plannedSets` (Open question 4), followed by ` · rest <r>s` using
       the existing `formatRestSeconds`, for example
       `3 sets done · planned 3 · rest 90s` (Open question 5);
     - an ordered list of **done sets only**, numbered `Set 1`, `Set 2`, ...
       by their position among the done sets (Open question 2):
       - load: `Set 1: 12.5 kg x 8 reps` (`formatLoadKg`, `formatReps`);
       - duration: `Set 1: 30:00` or `Set 1: 1:05:00` (`formatSeconds`);
     - with no done set: `No sets done.` instead of the list
       (Open question 3).
   - The exercise-level `done` flag is not shown; the sets say it.
   - After the exercises, a `Delete from history` button (scope item 9).
   - The detail is a live query: if the record disappears (deleted or
     imported away in another window), the screen switches to the
     not-found message.

   4a. **Duration** (Open question 6, changed by the developer).
   - The duration is `finishedAt − startedAt`, compared as instants (so a
     time-zone change between start and finish does not distort it),
     rounded down to whole seconds and formatted with `formatSeconds`
     (`52:30`, `1:05:00`).
   - It is shown **only** when all of these hold:
     - `finishedBy` is `"finish"`;
     - `finishedAt` is not earlier than `startedAt`;
     - the duration is at most 24 hours (86,400 s) (Open question 20).
   - Detail line: `Took 52:30`. List: ` · took 52:30` (scope item 3).
   - `finishedBy: "expiry"`: the detail shows `Finished automatically, so
     no duration.` instead of the `Took` line (Open question 21); the list
     shows no duration.
   - No `finishedBy` (a record from before this feature, or an import of
     one), a negative duration or one over 24 hours: no duration line and
     no explanation (Open question 22). A wrong duration is never shown.
5. **Detail states.**
   - While reading: the existing loading state.
   - Missing `id`, an `id` that matches no record, or an `id` of an
     in-progress record: `This workout isn't in your history.` and the
     `Back to history` link stays.
   - A failed database read (list or detail):
     `Couldn't load your history. Reload storva to try again.`
     (`role="alert"`). A failed read is never treated as an unreadable
     entry.
6. **Unreadable history entries** (Open question 14, confirmed).
   - An unreadable entry is shown in the list in its place by `startedAt`
     when that is a valid ISO 8601 datetime, otherwise after every
     readable item, in primary-key order.
   - It shows the text `Unreadable workout`, the same safe details as
     `workout-session` scope item 9a (the `workoutName` if it is a valid
     1-60 code-point name, `30 Nov 2026, 18:05` if `startedAt` is a valid
     datetime) and nothing else from the record, then:
     `storva can't read this finished workout, so its sets can't be
     shown. Nothing has been deleted.`
   - When its primary key is a string, `Unreadable workout` is a link to
     `/history/entry?id=<key>` (accessible name `Unreadable workout`
     followed by `, <name>` and `, <date and time>` for each safe detail
     shown). The detail shows the same text and safe details instead of
     the sets, and the `Delete from history` button (Open question 23).
   - With a primary key that is not a string, the item is not a link and
     has no action (left to `malformed-record-handling`).
   - There is no repair or export action for it here.
7. **Link from the post-finish summary** (Open question 12, confirmed).
   - After a manual `Finish`, `/session`'s `Workout saved.` summary gets a
     `View in history` link to `/history/entry?id=<id of the session just
     finished>`, placed before the existing `Home` link. Nothing else in
     the summary changes.
8. **Offline and quality.**
   - `/history` and `/history/entry` are static routes, precached with
     their RSC payloads like every other route (architecture 2.1, ADR
     0003); `entry` reads its `id` from the query string behind a
     `<Suspense>` boundary.
   - Deleting is a local IndexedDB write and works the same in airplane
     mode.
   - All formatting and classifying logic (ordering, counts, set lines,
     duration and when to show it, safe details) lives in pure
     `/lib/domain` functions.
9. **Deleting an entry** (Open question 10, changed by the developer).
   - Only on the detail page, as a `Delete from history` button, for a
     readable entry and for an unreadable one with a string key
     (Open question 24). There is no delete in the list and no bulk
     delete.
   - It opens the existing `ConfirmDialog` with
     `Delete this workout from your history? Its sets will be lost and
     can't be recovered. Exercise defaults stay as they are.` and the
     buttons `Delete` and `Cancel`. `Cancel` (or `Escape`) closes it,
     changes nothing and returns focus to `Delete from history`.
   - `Delete` runs one read-write Dexie transaction over
     `workout_sessions` only. It re-reads the record by key and deletes it
     only if it still exists with `status: "finished"`. Nothing else is
     read or written: no exercise, workout or `meta` entry changes.
   - **After a successful delete**, the app navigates to `/history`,
     where the entry is gone and the message `Deleted from history.`
     (`role="status"`) is shown above the list with focus on it
     (Open question 25). The message stays until the user leaves
     `/history`; it is not stored.
   - **Already gone** (deleted or imported away in another window while
     the dialog was open): nothing is deleted and the detail shows
     `This workout isn't in your history.`
   - **Status changed to in-progress** cannot happen for an existing id
     (no code path reopens a finished session); if it did, nothing is
     deleted and the not-found message is shown.
   - **Failure.** If the transaction fails, nothing is deleted, the dialog
     closes, the detail stays as it was and shows `Couldn't delete the
     workout. Try again.` (`role="alert"`, the wording
     `workout-management` uses), and focus returns to
     `Delete from history`. The message clears on the next delete attempt.
   - **Double tap.** While a delete is running, `Delete` and
     `Delete from history` are disabled, so one tap attempts one delete.
   - Deleting the session that the post-finish summary or Home's expiry
     notice refers to is allowed; their text is unchanged, and the
     `View in history` link then leads to the not-found message.

## Out of scope
Boundaries with other backlog features:
- **`workout-session`** keeps owning the session schema, finishing,
  expiry, discarding, the default write-back, and every write to
  `workout_sessions` other than this feature's delete. This feature adds
  `finishedBy` to its finished record and finish steps (scope item 1) and
  the `View in history` link to its post-finish summary (scope item 7).
  Its "Known limitations" are unchanged; R2 means a finished record with
  no done set can exist, and this feature shows it (Edge cases).
- **`malformed-record-handling`** (backlog entry extended at this
  Checkpoint to cover session records) owns repairing any record that
  fails its schema, records whose `status` is neither `"in-progress"` nor
  `"finished"`, and unreadable records whose key is not a string. This
  feature only shows an unreadable finished record and lets it be deleted
  (scope items 6 and 9).
- **`data-export-import`** owns exporting and importing
  `workout_sessions`, including finished ones, and whether an import
  accepts a malformed finished record (ADR 0008). Its export must carry
  `finishedBy` unchanged, and its import must accept a finished record
  with or without it (an export taken before this feature has none, and
  those sessions then show no duration). History needs no export code: it
  is a view over the same records, so a round-trip shows the same entries
  with the same values (Quest Brief criterion 4). After a confirmed
  import, the list and detail update live. A deleted entry is not in a
  later export, and an import from an earlier export brings it back.
- **`rest-timer`** may add an optional field such as `restEndsAt` to the
  session record. History ignores any field it does not list here.
- **`database-close-handling`** owns what the screens do when the browser
  closes the database. History uses the same loading and failed-read
  states as the other screens until then.

Minimum-scope calls for this iteration (confirmed at Herald's Checkpoint):
- Editing a history entry, undoing a delete, deleting from the list, or
  deleting several entries at once (Open questions 10 and 24).
- Rolling back exercise defaults when an entry is deleted (scope item 1).
- Home's "recent sessions" section from architecture section 3
  (Open question 11). Home gets only the `History` link.
- A link from Home's expiry notice to the entry it finished
  (Open question 13).
- Any "last time you did this workout or exercise" view, per-exercise
  history, charts, personal records, total volume, statistics, search,
  filters or paging (Open questions 9 and 15).
- Showing undone sets or the finish time (Open questions 2 and 6).
- Notes, sharing, or any unit other than kg and seconds (Quest Brief).

## Acceptance criteria
Criteria marked *(test)* become permanent automated tests. Fixtures are
seeded directly into `workout_sessions` unless a criterion says otherwise.

**Navigation and list**
1. Home's `Main` navigation shows `Workouts`, `Exercises`, `History`,
   `Settings`, in that order, and `History` goes to `/history`. *This
   changes `workout-management` criterion 1 (`Workouts`, `Exercises`,
   `Settings`), which is updated to this order.* *(test)*
2. With no `workout_sessions` records, `/history` shows heading `History`
   and `No finished workouts yet.` *(test)*
3. With only an in-progress record, `/history` shows
   `No finished workouts yet.` *(test)*
4. With three finished sessions started at 1 Dec 2026 09:00, 3 Dec 2026
   18:05 and 2 Dec 2026 07:30 (local), the list shows them in the order
   3 Dec, 2 Dec, 1 Dec. *(test)*
5. Two finished sessions with the same `startedAt` are listed in `id`
   ascending order. *(test)*
6. A finished session `Push day` with no `finishedBy`, started 30 Nov 2026
   18:05 local, with entries `Bench press` (3 sets, 2 done) and `Running`
   (1 set, done) shows `Push day`, `30 Nov 2026, 18:05` and
   `2 exercises · 3 sets done` with no `took`, and its link has the
   accessible name `Push day, 30 Nov 2026, 18:05` and goes to
   `/history/entry?id=<its id>`. *(test)*
7. A session with one exercise and one done set shows
   `1 exercise · 1 set done`. *(test)*
8. With 200 finished sessions seeded, all 200 are listed. *(test)*
9. While `/history` is open, finishing a session in another window (a
   second database connection) adds it to the top of the list without a
   reload. *(test)*

**Detail**
10. For `Push day` with `Bench press` (`plannedSets` 3, `restSec` 90, sets
    12.5 kg x 8 done, 12.5 kg x 6 not done, 15 kg x 1 done) and `Running`
    (`plannedSets` 1, `restSec` 60, one 30:00 set done), the detail shows
    `Push day`, `Started 30 Nov 2026, 18:05`, then `Bench press` with
    `2 sets done · planned 3 · rest 90s`, `Set 1: 12.5 kg x 8 reps`,
    `Set 2: 15 kg x 1 rep`, then `Running` with
    `1 set done · planned 1 · rest 60s` and `Set 1: 30:00`. The 6-rep set
    appears nowhere. *(test)*
11. A duration set of 3900 s shows as `1:05:00`; a load set of 0 kg x 10
    shows as `Set 1: 0 kg x 10 reps`. *(test)*
12. An exercise entry with no done set shows its name, `0 sets done ·
    planned <p> · rest <r>s` and `No sets done.` *(test)*
13. Four done sets against `plannedSets` 3 shows `4 sets done · planned 3`.
    *(test)*
14. Exercises appear in the record's `exercises` order, not alphabetically.
    *(test)*
15. After the exercise `Bench press` is renamed to `Flat bench` and the
    workout `Push day` is deleted, the list and detail still show
    `Push day` and `Bench press`. *(test)*
16. `/history/entry` with no `id`, with an unknown `id`, and with the `id`
    of an in-progress record each shows `This workout isn't in your
    history.` and a `Back to history` link. *(test)*
17. While a detail is open, replacing `workout_sessions` without that
    record (as an import does) switches it to the not-found message
    without a reload. *(test)*
18. A failed read on `/history` or `/history/entry` shows `Couldn't load
    your history. Reload storva to try again.` with `role="alert"`, and
    never the unreadable-entry text. *(test)*
19. Opening the list and a detail writes nothing: `workout_sessions`,
    `exercises`, `workouts` and `meta` are unchanged afterwards. *(test)*

**Unreadable entries**
20. A record with `status: "finished"` whose set has `reps: 0`, a valid
    `workoutName` `Leg day`, a valid `startedAt` and a string key, seeded
    with two readable entries, shows in the list as an item with
    `Unreadable workout`, `Leg day`, its date and time, and the message of
    scope item 6, in `startedAt` order; `Unreadable workout` links to
    `/history/entry?id=<key>` with the accessible name
    `Unreadable workout, Leg day, <date and time>`; both readable entries
    are still listed and linked. *(test)*
21. An unreadable finished record with no usable `workoutName` or
    `startedAt` shows only `Unreadable workout` and the message, after
    every readable item. With a non-string key it is not a link. *(test)*
22. `/history/entry?id=` of an unreadable finished record shows
    `Unreadable workout`, its safe details, the message and
    `Delete from history`, and no sets. *(test)*

**Post-finish link**
23. After a manual `Finish`, the `Workout saved.` summary shows a
    `View in history` link to `/history/entry?id=<the finished session's
    id>`, before the `Home` link; following it shows that session's
    detail. *This changes `workout-session` criterion 18 ("then a `Home`
    link"), which is updated to expect `View in history` then `Home`.*
    *(test)*

**Duration and `finishedBy`**
24. A manual `Finish` stores `finishedBy: "finish"` on the finished record;
    an expiry that finishes a session stores `finishedBy: "expiry"`; an
    in-progress record with any `finishedBy` fails the session schema.
    *This changes `workout-session` scope items 1, 8 and 9: its tests
    that check the exact stored finished record are updated to expect
    `finishedBy`, and nothing else in them changes.* *(test)*
25. A finished record without `finishedBy` (as written before this
    feature) still passes the session schema, and the current
    `workout_sessions` schema declaration (`version(1)`) is unchanged.
    *(test)*
26. A record with `finishedBy: "finish"`, `startedAt` 18:05:00 and
    `finishedAt` 18:57:30 the same day shows `Took 52:30` on the detail
    and `· took 52:30` in its list row; one of 3 h 5 min shows
    `Took 3:05:00`. *(test)*
27. The duration is measured between the stored UTC `Z` instants, not
    the local wall-clock text, with the test's time zone set to
    `Europe/London`: a `finishedBy: "finish"` record with `startedAt`
    `2026-10-25T00:30:00.000Z` (01:30 BST) and `finishedAt`
    `2026-10-25T01:25:00.000Z` (01:25 GMT, after the clocks went back)
    shows `Took 55:00`, and one from `2026-12-01T23:40:00.000Z` to
    `2026-12-02T00:35:00.000Z` (across midnight) shows `Took 55:00`.
    *(test)*
28. A record with `finishedBy: "expiry"` shows
    `Finished automatically, so no duration.` on the detail and no `took`
    in the list. *(test)*
29. With `finishedBy: "finish"`, a `finishedAt` earlier than `startedAt`
    and a duration of 24 h 0 min 1 s each show no duration line and no
    `took`; a duration of exactly 24 h shows `Took 24:00:00`; a duration
    of 0 s shows `Took 0:00`. A record with no `finishedBy` shows no
    duration line whatever its dates. *(test)*

**Deleting an entry**
30. On a readable entry's detail, `Delete from history` opens the dialog
    with the text of scope item 9; `Cancel` closes it, changes nothing and
    returns focus to `Delete from history`. *(test)*
31. Confirming `Delete` removes that record only (other finished records
    and the in-progress record remain), navigates to `/history`, which no
    longer lists it and shows `Deleted from history.` with
    `role="status"` and focus on it. *(test)*
32. Deleting a finished session whose finish raised `Bench press` from
    10 kg x 8 to 12.5 kg x 8 leaves `Bench press` at 12.5 kg x 8;
    `exercises`, `workouts` and `meta` are unchanged by the delete.
    *(test)*
33. When the delete transaction fails, nothing is deleted, the detail
    stays, `Couldn't delete the workout. Try again.` is shown with
    `role="alert"`, and focus is on `Delete from history`. *(test)*
34. When the record is deleted in another window while the dialog is
    open, confirming deletes nothing and the detail shows
    `This workout isn't in your history.` *(test)*
35. Two quick taps on `Delete` attempt one delete. *(test)*
36. An unreadable finished entry with a string key can be deleted from its
    detail the same way, and afterwards no longer appears in the list.
    *(test)*
37. While `/history` is open, deleting an entry in another window removes
    it from the list without a reload. *(test)*

**Device, offline and quality**
38. On the installed app in airplane mode, after it has been opened once
    online: finish a workout done as in Quest Brief criterion 2, step 3,
    open `History`, open the entry, and see every done set with the load,
    reps and durations actually used and a `Took` line. Then delete a
    second, throwaway finished workout from history and see it gone. This
    works through a cold launch, in-app navigation and a normal reload of
    both `/history` and `/history/entry?id=...`, with no Console errors
    and no failed requests. This is Quest Brief criterion 2, step 5.
39. After closing the app and restarting the phone, still in airplane mode,
    the entry from criterion 38 is listed with the same values and the
    deleted one is still gone (Quest Brief criterion 3, for history).
40. All new UI uses `styles/tokens.ts` values (through `styles/controls.ts`
    where a shared style exists) and meets the UX/Frontend Guild's
    contrast and `sizing.touchTarget` rules. Each list item is in a
    `<ul>`, each set list is an `<ol>`, headings go `h1` then `h2`, and
    long names wrap without horizontal scrolling at 360 px wide. The list,
    the detail and the delete flow (dialog, focus after cancel, after
    success and after failure) each get one screen-reader and keyboard
    spot check logged in `docs/accessibility.md`.
41. All UI text is in English (Code Style Guild, "Language"). The ordering,
    counting, set-line formatting, duration rules and unreadable
    classification live in `/lib/domain` and meet the Testing/QA Guild's
    `/lib` coverage and edge-case rules.

## Edge cases
- **Workout or exercise renamed or deleted.** Snapshots are shown
  (criterion 15). Two sessions of a workout renamed in between show
  different names; that is correct.
- **Same workout twice in a day.** Two items with the same name; the
  accessible names differ by time. Same minute: both share the accessible
  name; the `id` order keeps them stable (criterion 5).
- **Device clock moved back.** `finishedAt` can be earlier than
  `startedAt` (`workout-session` Edge cases). History orders by
  `startedAt`; the duration is hidden when negative (criterion 29).
- **Device clock moved forward** during a workout. The duration is too
  long; above 24 hours it is hidden, below that it is shown as measured
  (Open question 20).
- **Time zone change.** Times show in the device's current time zone, so
  an entry may show a different clock time after travel. Order and
  duration use the stored instants, so they do not change (criterion 27).
- **Finished by hand after midnight** (screen left open, no expiry check,
  `workout-session` Edge cases). `finishedBy` is `"finish"`, so the real
  duration is shown, even though it spans two dates.
- **Expired session.** Its `finishedAt` is the time of the expiry check,
  possibly days later; it shows `Finished automatically, so no duration.`
- **Records from before this feature.** No `finishedBy`, so no duration,
  including on sessions that really were finished by hand (Open question
  18).
- **Rollback to a build without `finishedBy`, then forward again.**
  Records keep the field; sessions finished on the old build show no
  duration (scope item 1).
- **Finished with no done set** (`workout-session` Known limitation R2).
  Listed as `<n> exercises · 0 sets done`; every exercise shows
  `No sets done.`
- **Largest session.** 30 exercises with 20 done sets each: all 600 set
  lines are shown; the page scrolls vertically only.
- **Many sessions.** Years of daily use is about 1,000+ records, each read
  in full to build the list. Accepted for now (Open question 9).
- **Session finished while `/history` is open in another window.** Appears
  live (criterion 9). A session expired at app level while `/history` is
  open also appears live.
- **Deleting the only entry.** `/history` shows `Deleted from history.`
  and `No finished workouts yet.`
- **Deleting an entry whose exercise or workout no longer exists.** Allowed;
  nothing else is touched.
- **Deleting, then importing an older export.** The entry comes back
  (`data-export-import` replaces everything).
- **Exercise delete after deleting history.** Unaffected: only an
  in-progress session blocks an exercise delete (`exercise-management`
  scope item 7).
- **Unknown extra field** on a record (for example a future `restEndsAt`):
  ignored if the schema accepts it; if the schema rejects it, the entry is
  unreadable rather than crashing the list.
- **`finishedBy` with any other value** (for example from a hand-edited
  import): the record fails the schema and is shown as unreadable.
- **Status neither value.** Not shown in history; left to
  `malformed-record-handling`.
- **Detail of a session finished in another window after the summary's
  link was followed.** The link is only shown after the finish committed,
  so the record exists; if it is then deleted or imported away, criterion
  17 or 34 applies.

## Open questions / assumptions
Items 1-17 were settled at Herald's Checkpoint. Items 18-27 are new from
the amendment and are proposed defaults.

1. **Confirmed. Routes and navigation.** `/history` and
   `/history/entry?id=`; a `History` link on Home between `Exercises` and
   `Settings`.
2. **Confirmed. Undone sets** are hidden; done sets are renumbered
   `Set 1..n` among themselves.
3. **Confirmed. Exercise with no done set** is still listed, with
   `No sets done.`
4. **Confirmed. Planned versus done:** `<d> sets done · planned <p>`.
5. **Confirmed. Rest per exercise:** ` · rest <r>s`.
6. **Changed by the developer. Times shown.** Start date and time, plus
   the duration for a session ended with `Finish` (scope item 4a). Still
   no finish time.
7. **Confirmed. Order:** newest `startedAt` first, ties by `id`;
   unreadable entries without a valid `startedAt` last.
8. **Confirmed. List row content:** name, start date and time,
   `<n> exercises · <m> sets done` (plus the duration, Open question 19).
9. **Confirmed. No paging:** every entry is shown.
10. **Changed by the developer. Delete an entry:** in scope (scope item
    9). Editing stays out of scope.
11. **Confirmed. Home "recent sessions":** out of scope.
12. **Confirmed. `View in history` link** on the post-finish summary.
13. **Confirmed. Expiry notice link:** none in this iteration.
14. **Confirmed. Unreadable finished records** are shown with safe details
    and a message. `malformed-record-handling`'s backlog entry was
    extended to session records, including records whose `status` is
    neither value. (Deleting one is now possible: Open question 23.)
15. **Confirmed. "Last time you did this":** out of scope.
16. **Confirmed (amended by the `finishedBy` decision). Technical
    assumption, for Artificer.** No Dexie `version(2)`: `finishedBy` is
    not indexed, and the list reads via the existing `startedAt` index (or
    the whole table) and keeps `status: "finished"` records in memory. A
    finished-only schema may be exported from `lib/domain/workoutSession.ts`
    as an additive change.
17. **Confirmed. Assumption.** History uses snapshots only; it never reads
    `exercises` or `workouts`. Its only write is the delete.
18. **Records from before `finishedBy`.** *Recommended:* show no duration
    for them, ever; no backfill, because no stored data tells a `Finish`
    from an expiry. Alternative: guess `"finish"` when `startedAt` and
    `finishedAt` fall on the same local date (wrong for a session finished
    by hand after midnight; right in most real cases).
19. **Duration in the list row.** *Recommended:* yes, appended as
    ` · took 52:30`, so a glance at the list shows how long each workout
    was. Alternative: detail only, to keep rows short.
20. **Implausible duration limit.** *Recommended:* hide a duration over 24
    hours (a forward clock jump); show anything from 0 s to 24 h as
    measured. Alternative: a lower limit such as 6 hours, which could hide
    a real, very long session.
21. **Text for an expired entry.** *Recommended:*
    `Finished automatically, so no duration.` on the detail only, so the
    missing duration is explained. Alternative: show nothing.
22. **Text when the duration is unknown or implausible.** *Recommended:*
    show nothing, as an explanation of old data or clock changes would
    only confuse. Alternative: `Duration not available.`
23. **Unreadable entries can be deleted.** *Recommended:* yes, from their
    detail page when the key is a string, with the same confirmation:
    deleting reads no field but the key, and it is the only way out until
    `malformed-record-handling` exists. Their list item becomes a link to
    that detail. Alternative: no actions, leave them to
    `malformed-record-handling`.
24. **Where Delete lives.** *Recommended:* only on the detail page, one
    entry at a time, so the user has seen what they are deleting.
    Alternative: also a per-row delete in the list.
25. **After a successful delete.** *Recommended:* go to `/history` with a
    `Deleted from history.` status message and focus on it. Alternative:
    stay on the detail page showing `Deleted from history.` with a
    `Back to history` link.
26. **No undo.** *Recommended:* none; the confirmation says it can't be
    recovered, and an export is the backup. Alternative: an `Undo` on the
    status message.
27. **Field name and values.** *Recommended:* `finishedBy: "finish" |
    "expiry"` (scope item 1). Artificer may rename it at its Checkpoint
    before release; after release the name is part of the export format
    (ADR 0008).
