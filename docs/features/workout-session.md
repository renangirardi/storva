# Feature Brief: workout-session

Written by Herald (Feature Brief Mode) during
`/quest-forge workout-session`. Backlog entry: `docs/feature-backlog.md`,
**workout-session**. Approved at Herald's Checkpoint with three changes
decided by the developer: reps come from the heaviest done set (Open
question 1), defaults only go up (Open question 2), and an in-progress
session expires when the local calendar date changes (Open question 5).
Amended after Sentinel's Checkpoint, where the developer chose to fix how an
unreadable in-progress record is handled. The behaviour itself (scope item
9a, Open question 21) was Herald's proposal, confirmed by the
developer. Amended again after Warden's review: the developer approved when
typed values are saved (Open question 22) and the expiry notice on
`/session` (Open question 23). Herald's own proposals from that amendment
(Open question 24) were confirmed by the developer too.

## Title
Workout session: start a workout, work through it set by set, then finish
it (saving it to history and updating each exercise's defaults) or discard
it.

## Context
This is the Quest Brief's "Train" and "Learn from the last session"
capabilities (Quest Brief, Scope; acceptance criterion 2, steps 3, 5 and 6).
It turns a workout from `workout-management` into a `workout_sessions`
record. While the record is `in-progress` it holds the developer's per-set
values. Once it is `finished` it is the history record `workout-history`
will display, and it has written the new defaults back to the
`exercise-management` records. It runs inside the existing app shell from
`pwa-offline-shell` and honours the contracts the three earlier Feature
Briefs set for it.

## Scope
Structural decisions come from `docs/architecture.md` sections 2.1, 3 and
4.3 and are not repeated here.

1. **Session record and schema (the contract `workout-history`,
   `rest-timer` and `data-export-import` build on).**
   - One Zod schema in `/lib/domain` is the single source of truth for a
     valid session. The TypeScript type is inferred from it. The
     `workoutSessions` table in `lib/db/storvaDatabase.ts` is typed with
     this record instead of the bare `StoredRecord`. No Dexie version
     change: the `version(1)` indexes (`id, startedAt, *exerciseIds`) are
     enough, and finding the in-progress session keeps filtering in memory,
     as `hasInProgressSession` already does.
   - **Record shape** (the same for both statuses, except `finishedAt`):

     | Field | Rule |
     |---|---|
     | `id` | UUID. |
     | `status` | `"in-progress"` or `"finished"`. The `pwa-offline-shell` contract: "in a workout" means a record with `"in-progress"`. |
     | `workoutId` | UUID of the workout it was started from. Written on every session (`workout-management` contract). May dangle once the workout is deleted. |
     | `workoutName` | Snapshot of the workout's name when the session started. |
     | `startedAt` | ISO 8601, set at start. |
     | `finishedAt` | ISO 8601, set at finish. Required when `status` is `"finished"`, absent when `"in-progress"`. Not checked against `startedAt`; a device clock change must not make a session unsaveable. |
     | `createdAt`, `updatedAt` | ISO 8601, set by the existing timestamp hooks. |
     | `exerciseIds` | The `exerciseId` of every entry in `exercises`, in the same order, no repeats. Feeds the `*exerciseIds` index, and `exercise-management`'s delete check reads it. |
     | `exercises` | 1 to 30 entries, in the workout's order at start (shape below). |

   - **Exercise entry**: `{ exerciseId, exerciseName, measurementKind,
     plannedSets, restSec, done, sets }`.
     - `exerciseName` and `measurementKind` (`"load"` or `"duration"`) are
       snapshots of the exercise at start.
     - `plannedSets` is a snapshot of the workout item's planned sets
       (1-20). It is kept for history ("planned 3, did 4") and is never
       written back to the workout.
     - `restSec` is the exercise's rest for this session: copied from
       `defaultRestSec` at start, editable during the session. Its range is
       the exercise schema's rest range, 0-1800 whole seconds.
     - `done` is a boolean (scope item 5).
     - `sets` has 1 to 20 entries, in order. Set numbers are positions
       (`Set 1`, `Set 2`, ...), not stored.
   - **Set**: a discriminated union on `kind` that must match the entry's
     `measurementKind`:
     - `{ id, kind: "load", loadKg, reps, done }`
     - `{ id, kind: "duration", durationSec, done }`

     `id` is a UUID, so a set keeps a stable identity when sets are added or
     removed. This is an addition to architecture 4.3's set shape. `loadKg`,
     `reps` and `durationSec` use exactly the exercise schema's ranges
     (load 0-500 kg in 0.25 steps, reps 1-100, duration 1 s-4 h, whole
     seconds). The session schema reuses those field schemas from
     `lib/domain/exercise.ts`. It does not copy the numbers.
   - **`-0` is normalised to `0` in the schemas themselves.** This feature
     is the first writer of exercise records that is not the exercise form.
     So every numeric field schema in `lib/domain/exercise.ts` (load, reps,
     duration, rest) and every numeric field in the session schema turns
     `-0` into `0` (the `n + 0` normalisation Warden recommended). After
     that, a direct schema call, a write-back and a session write can never
     store `-0`. The exercise form's existing `+ 0` stays as it is.
   - Every write to `workout_sessions` passes through this schema. A record
     that fails it is never stored.
2. **Starting a workout (Home).**
   - When there is no in-progress session, Home shows a section headed
     `Start a workout` above the `Main` navigation. It lists every workout,
     A-Z (the existing `compareNames`). Each row shows the workout name, its
     summary (the existing `formatWorkoutSummary`) and a `Start` button.
     The button's accessible name is `Start, <workout name>` (an
     `aria-label` that begins with the visible label).
   - With no workouts, the section shows `No workouts yet.` and a
     `New workout` link to `/workouts/new`.
   - Tapping `Start` runs one Dexie transaction over `workouts`,
     `exercises` and `workout_sessions`:
     1. If any readable session is already in progress, nothing is created
        and the app opens `/session` (the existing one). If only unreadable
        ones are, nothing is created and the row shows the scope item 9a
        refusal.
     2. If the workout no longer exists, nothing is created and the row
        shows `This workout no longer exists.`
     3. If any item's exercise no longer exists (only possible through an
        import, `workout-management` scope item 8), nothing is created and
        the row shows `This workout has a missing exercise. Edit the workout
        before starting it.`
     4. Otherwise it creates the session (scope item 1) and the app opens
        `/session`. Each entry copies the exercise's current name, kind and
        `defaultRestSec`, plus the item's `plannedSets`. It then gets exactly
        `plannedSets` sets, each pre-filled from the exercise's current
        defaults (`defaultLoadKg` and `defaultReps`, or
        `defaultDurationSec`), with `done: false`. The entry also starts
        with `done: false`.
   - There is no confirmation before starting. A start by mistake is undone
     with `Discard workout` (scope item 7).
   - After the start transaction, this feature never reads the workout
     again (`workout-management` contract).
3. **Resuming (Home).** While a session is in progress, Home shows a
   `Workout in progress` section in place of `Start a workout`. It holds the
   session's `workoutName`, `Started <date>, <time>` (for example
   `Started 30 Nov 2026, 18:05`, in device-local time, 24-hour clock, English
   month abbreviations), a `Resume` link to `/session` and a
   `Discard workout` button (scope item 7). There is no automatic redirect
   to `/session` on launch. The section follows the database live, so a
   session started, finished or discarded in another window updates it. A
   session from an earlier calendar day is never offered for resuming; it
   expires first (scope item 9).
4. **The session screen (`/session`).** A static route (architecture 2.1)
   with no query string, because at most one session is in progress.
   - `ScreenNav`'s `Home` link at the top. Leaving the screen never ends the
     session.
   - Heading: the session's `workoutName`.
   - One section per exercise entry, in order, headed with `exerciseName`.
     Under the heading: `<d> of <n> sets done` and, when the entry is done,
     a `Done` marker.
   - **Rest field**, one per exercise: `Rest (seconds)`, a single
     whole-number field (`inputMode="numeric"`), pre-filled with `restSec`.
   - **One row per set**, labelled `Set <n>`:
     - load-based: `Load (kg)` (`inputMode="decimal"`, `.` or `,`) and
       `Reps` (`inputMode="numeric"`);
     - duration-based: `Minutes` and `Seconds` (the existing
       `MinutesSecondsField`);
     - a `Done` checkbox (scope item 5).

     Accessible names add the set and exercise after the visible label,
     following the storva pattern (for example
     `Load (kg) for set 2 of Bench press`,
     `Done, set 2 of Bench press`). No hidden context text starts with
     punctuation.
   - **Per exercise**, below its sets: `Add set` and `Remove last set`
     (scope item 6), and a `Mark exercise done` / `Mark exercise not done`
     toggle button (scope item 5).
   - At the bottom: `Finish workout` (primary) and `Discard workout`
     (secondary).
   - With no in-progress session, readable or not (none was started, or it
     was finished or discarded in another window, or by an import; for an
     unreadable one see scope item 9a), the screen writes nothing and shows
     a `Home` link and the first of these that applies:
     1. the summary, right after `Finish` in this window (scope item 8);
     2. the undismissed expiry notice (scope item 9), if it is about the
        session this screen was showing;
     3. `This workout was already finished or discarded in another window.`,
        if this window's finish or edit was refused (scope items 7 and 8);
     4. any other undismissed expiry notice, even if that session expired
        before the screen opened;
     5. `No workout in progress.`

     `/session` has no `OK`: the notice is dismissed on Home. Dismissing it,
     in this or another window, moves the screen on to the next state live.
   - **State belongs to one session**, identified by its `id`. Drafts,
     validation errors, save and finish messages, and the open finish dialog
     are all cleared when the screen shows a different session or none (a
     discard, finish, expiry or import here or in another window). None
     carries over to another session, even one with the same exercises. The
     states 1-4 above, `Your last change wasn't saved.` (scope item 7), and
     the messages of a write under way when a session became unreadable
     (Edge cases) are the only ones kept, and only until another session is shown (the summary stays until
     the screen is left).
5. **Marking done.**
   - Each set's `Done` checkbox toggles that set's `done`. A done set stays
     editable.
   - When a set change leaves every set of an entry done, the entry becomes
     done automatically. Unchecking a set of a done entry makes the entry
     not done.
   - `Mark exercise done` sets the entry's `done` without touching its sets
     (for example to mark an exercise finished early). `Mark exercise not
     done` clears it, again without touching the sets.
   - Only **set** `done` flags affect the defaults (scope item 8). The
     entry's `done` is a progress marker for this screen and for history.
6. **Adding and removing sets.**
   - `Add set` appends one set, copying the values of the entry's current
     last set, with `done: false`. It is unavailable at 20 sets, with the
     hint `An exercise can have at most 20 sets.`
   - `Remove last set` removes the last set, done or not, with no
     confirmation. It is unavailable when only one set is left.
   - Both use `aria-disabled` (not `disabled`) when unavailable, because a
     tap can make the control itself unavailable while it has focus (the
     storva pattern from `workout-management`).
   - Adding a set to an entry that was done (all sets done) makes the entry
     not done, by the rule in scope item 5. Removing the only undone set
     makes it done.
7. **Saving without a Save button, and discarding.**
   - **Drafts.** Typed text that is not in the record yet is a draft. It
     stays on screen, and nothing is written per keystroke. `Minutes` and
     `Seconds` of one set are one field with one draft.
   - **When valid drafts are written** (Open question 22):
     - when the field loses focus (for duration, when focus leaves both of
       its inputs). Leaving a field with no draft writes nothing;
     - when a set is marked `Done`, and before any other action below;
     - on `Finish`, before its preconditions and again before its
       transaction (scope item 8);
     - when the app goes to the background (`visibilitychange` to hidden).
       The text stays on screen so typing can continue;
     - when the screen is left (below).

     Accepted consequences: a forced kill while typing loses only the last
     unwritten value, and going to the background mid-typing can store a
     partial value (`1` on the way to `12`).
   - **Actions are immediate**: `Done` checkboxes, the exercise done toggle,
     `Add set` and `Remove last set`. With drafts pending, every valid draft
     of the session is saved first, then the action applies. If such a save
     fails, the action does not proceed: the control keeps its state and the
     save-failed message shows. Saves and actions run one at a time, in the
     order they were made. An invalid draft does not block these actions;
     they use the last stored value.
   - Each write is applied inside a transaction to the freshly read record,
     changing only the field or value that changed.
   - **Session no longer in progress.** A save or action that finds its
     session finished or discarded writes nothing. The screen straight away,
     without waiting for the database's live update, shows state 2 or 3 of
     scope item 4 followed by `Your last change wasn't saved.`
     (`role="alert"`). The same line is added whenever the session shown
     ends other than through this window's own `Finish` or `Discard` while a
     valid draft is unsaved.
   - **Field validation while typing.** Each field is validated against the
     schema's rules as it changes. An invalid draft (empty, out of range,
     not a number) is **never** written. It keeps its text, also after
     losing focus, and shows its message below it, with
     `aria-invalid="true"` and `aria-describedby`. The record keeps the last
     stored value, which is what a reload shows. Messages are the existing
     `exercise-management` texts:
     - load: `Enter a load in kg.` / `Load must be a number.` /
       `Load must be between 0 and 500 kg.` /
       `Load must be in steps of 0.25 kg.`
     - reps: `Enter the number of reps.` /
       `Reps must be a whole number from 1 to 100.`
     - duration: `Enter a duration.` /
       `Minutes and seconds must be whole numbers.` /
       `Seconds must be from 0 to 59.` /
       `Duration must be between 0:01 and 4:00:00.`
     - rest: `Enter a rest time in seconds.` /
       `Rest must be a whole number of seconds.` /
       `Rest must be between 0 and 1800 seconds.`
   - **Write failure** (for example quota exceeded): the draft stays on
     screen, also after losing focus, with `Couldn't save your last change.
     Try again.` (`role="alert"`, one message for the screen). Every later
     save point above retries it. The message stays while **any** field is
     still unsaved: saving another field does not hide it. After a failed
     action with no unsaved field, the next successful write removes it.
     Typing an invalid value replaces the failed draft, and then its
     validation message applies.
   - **Leaving the screen** (a link, browser back, any client-side unmount):
     leaving is not blocked or delayed. Valid drafts are saved as the screen
     goes, before any expiry check the next screen makes. If that fails, the
     value is lost and one error line is logged. Invalid drafts are lost.
     `Resume` shows what is stored.
   - **A set or exercise entry that disappears** (`Remove last set`, or
     another window) takes its drafts and errors with it. They are not save
     failures and block nothing.
   - **Discard.** `Discard workout` (on `/session` and on Home) opens
     `ConfirmDialog` with `Discard this workout? The sets you entered will
     be lost. Exercise defaults stay as they are.` and `Discard` / `Cancel`.
     `Discard` deletes the session record permanently and opens Home. It is
     not kept in history, and no exercise is changed. Initial focus is on
     `Cancel`.
     - Confirming drops every draft. Discard never waits for a draft to
       save, and a failed save never blocks it. A save still under way
       neither restores the record nor shows a message. `Cancel` keeps
       drafts, errors and messages.
     - After a successful discard **on Home**, focus moves to the heading of
       the first session section Home then shows: normally
       `Start a workout`. The heading is focusable by script only. This also
       applies to scope item 9a's discard.
8. **Finishing.**
   - `Finish workout` first saves every valid draft, including ones whose
     earlier save failed. If a save fails, the dialog does not open and
     `Couldn't save your last change. Try again.` is shown next to
     `Finish workout` (`role="alert"`). It then checks the updated record:
     - If any field shows a validation error, the session is not finished,
       focus moves to the first invalid field (top to bottom), and the
       message `Fix the highlighted fields before finishing.` is shown next
       to `Finish workout` (`role="alert"`).
     - If no set in the whole session is done, the session is not finished
       and the message `Mark at least one set done, or discard the workout.` is
       shown the same way.
   - Otherwise `ConfirmDialog` opens with `Finish this workout? Exercise
     defaults will be updated from the sets marked done.` When some sets are
     not done, it adds `<n> sets are not marked done and won't count.`
     (`1 set is not marked done and won't count.` for one). Buttons:
     `Finish` / `Cancel`.
   - Confirming `Finish` first saves any draft still pending (for example
     one whose background save failed while the dialog was open). If that
     fails, the dialog closes and the session is not finished, as above. A
     finish never stores an older value in place of an unsaved valid one.
     It then runs **one Dexie transaction** over `workout_sessions` and
     `exercises` (architecture 4.3):
     1. Re-read the session. If it is no longer in progress (finished or
        discarded in another window), write nothing and straight away,
        without waiting for the database's live update, replace the dialog
        and the fields with state 2 or 3 of scope item 4 (normally
        `This workout was already finished or discarded in another
        window.`).
     2. For each entry with at least one done set, read its exercise and
        compute the new defaults with the pure function
        `computeUpdatedDefaults` (`/lib/domain`). Only **done** sets count,
        and load, reps and duration **only ever go up** (Open questions 1
        and 2):
        - **load-based.** The session result is the **heaviest done set**:
          its `loadKg`, and its `reps`. When several done sets share that
          highest load, their highest `reps` is used. Then, against the
          exercise's current defaults:
          - session load **greater** than `defaultLoadKg`: the new defaults
            are the session load and the session reps (the reps may be
            lower than the old default reps);
          - session load **equal** to `defaultLoadKg`: load unchanged,
            `defaultReps` = the higher of the current default reps and the
            session reps;
          - session load **lower** than `defaultLoadKg`: load and reps
            unchanged.
        - **duration-based.** `defaultDurationSec` = the higher of the
          current default and the longest done `durationSec`.
        - **both kinds.** `defaultRestSec` = the entry's `restSec` at finish,
          whether that is higher or lower than before. Rest is a preference,
          not a performance (Open question 18).

        The result is validated with the exercise schema and written to the
        exercise. Only `measurement` and `defaultRestSec` can change.
        `name`, `id` and `createdAt` are untouched, and `updatedAt` moves
        forward.
     3. Entries with no done set leave their exercise completely unchanged,
        rest included. Entries whose exercise no longer exists, or whose
        exercise's kind no longer matches `measurementKind` (only possible
        through an import), are skipped the same way and do not block the
        finish.
     4. Set `status: "finished"` and `finishedAt` = now. The sets are kept
        exactly as they are, done or not, for `workout-history`.

     If anything in the transaction fails, nothing is written (no
     half-finished session, no partly updated defaults), and the screen
     shows `Couldn't finish the workout. Try again.` with the session still
     in progress.
   - `plannedSets` is never written back to the workout, and the workout
     record is not read or written at all.
   - **After finishing**, the screen shows `Workout saved.` (`role="status"`,
     with focus moved to it) and one line per exercise, in session order:
     - with at least one done set: `<name>: <defaults summary after the
       finish>` using the existing `formatExerciseSummary`, for example
       `Bench press: 12 kg x 8 reps · rest 120s`. This line is shown even
       when the up-only rule kept load, reps or duration as they were;
     - not updated: `<name>: no sets done, defaults unchanged`,
       `<name>: exercise no longer exists, defaults unchanged`, or
       `<name>: exercise type changed, defaults unchanged`. A missing or
       type-changed exercise (import only) takes precedence over
       `no sets done`, so an entry that is both shows the former.

     Below that is a `Home` link. This summary lives only in this screen's
     memory. A reload shows an undismissed expiry notice if there is one,
     otherwise `No workout in progress.` (scope item 4). The record itself
     is in history.
9. **Expiry when the day changes.**
   - **Rule.** An in-progress session expires once the device's **local
     calendar date** is later than the local calendar date of its
     `startedAt`. It is a change of calendar day, not 24 hours: a session
     started at 23:30 expires at 00:00. Both dates are read in the device's
     current time zone. This is a pure `/lib` function of
     (`startedAt`, `now`).
   - **When it is checked.** Not on a timer. It is checked at app level
     (the app shell, once the database is open) at each launch and each
     time the app becomes visible again (`visibilitychange`). Home and
     `/session` also check it when they are opened. An app left open on
     screen across midnight therefore expires its session at the next of
     those events.
   - **What happens** (Open question 5):
     - **At least one set done.** The session is finished through the normal
       finish path (scope item 8: same transaction, same write-back rules,
       same skips). It ends with `status: "finished"` and `finishedAt` =
       the time of the check. There is no confirmation dialog.
     - **No set done.** The session record is deleted, exactly like
       `Discard` (scope item 7): no history entry and no default change.
     - Expiry uses what is stored and never waits for a draft. Valid drafts
       were normally saved on going to the background. One still unsaved is
       lost, and `/session` says so (scope item 7).
     - A readable record holds only valid values (scope item 7), so text
       that was invalid on screen never blocks an expiry. An unreadable
       record never expires (scope item 9a).
   - **Notice.** The outcome is stored in `meta` under
     `sessionExpiryNotice` as `{ outcome: "finished" | "discarded",
     workoutName, startedAt }`. It is device-local, like every `meta`
     entry, so it is never exported. Home shows it as a `role="status"`
     message with an `OK` button. `OK` deletes the key. A later expiry
     replaces it. Exact texts, with the date in the scope item 3 format
     (`30 Nov 2026`):
     - finished: `Your "<workoutName>" workout from <date> was finished
       automatically because the day changed. Exercise defaults were
       updated from the sets marked done.`
     - discarded: `Your "<workoutName>" workout from <date> was discarded
       automatically because the day changed and no set was marked done.`

     With no session in progress and an undismissed notice, `/session` shows
     the same text and a `Home` link instead of `No workout in progress.`,
     whether the session expired while the screen was open or before it was
     opened (order in scope item 4). The notice stays on Home until `OK` is
     tapped. After that, `/session` shows `No workout in progress.`
   - **Releases everything an in-progress session holds.** Once the
     session is finished or deleted by expiry, the update banner is no
     longer suppressed, and the exercise and workout delete blocks lift.
     Nothing extra is needed for this, because all three read `status`.
   - **Clock moved backwards.** When the device's local date is *earlier*
     than the session's start date (the clock or time zone was set back),
     the session does **not** expire. It stays in progress until a check
     sees a local date later than the start date. `finishedAt` is still the
     time of the finish, even if that is before `startedAt` (Edge cases).
   - **Failure.** If the automatic finish or delete fails, the session stays
     in progress, no notice is written, a `console.error` line is logged in
     the Monitoring Guild's JSON shape, and the next check tries again.
   - **Two windows.** The expiry runs in a transaction that re-reads the
     session, so only one window finishes or deletes it. The other finds it
     already gone and writes nothing.
9a. **An in-progress record that can't be read** (Open question 21).
   - **Definition.** A record with `status: "in-progress"` that the database
     returned but that fails the session schema (an import or old data).
     Every in-progress record is checked on its own, so one unreadable
     record never hides a readable one. In scope items 2 to 9, "in-progress
     session" means a readable one unless stated otherwise.
   - **A failed read is different.** A database error is never treated as an
     unreadable record and never offers a discard. Home keeps
     `Couldn't load the workout in progress. Reload storva to try again.`
     and `/session` keeps `Couldn't load the workout. Reload storva to try
     again.`
   - **Never changed automatically.** The app never deletes, repairs,
     finishes or edits it, including on expiry. Only the developer's
     `Discard` or a confirmed import (`data-export-import`) removes it.
   - **Home** shows one section per unreadable record, in primary-key order,
     above the session area: heading `Workout in progress`, then this message
     (`role="alert"`):
     `storva can't read this workout in progress, so it can't be resumed or
     finished. Nothing has been deleted. To start another workout, discard
     it first.`
     and a `Discard workout` button. There is no `Resume`. Below it, Home
     shows the normal `Workout in progress` section if there is a readable
     session, and otherwise the `Start a workout` list.
   - **Safe details.** Between heading and message, each only when usable:
     - `workoutName`, if it is a string of 1 to 60 code points after name
       normalisation, as plain text;
     - `Started <date>, <time>`, if `startedAt` is a valid ISO 8601 datetime.

     Nothing else from the record is shown. With neither usable, only the
     heading, message and button appear.
   - **`/session`** shows the same sections and a `Home` link when no
     readable session is in progress, in place of
     `No workout in progress.` An undismissed expiry notice or the "already
     finished" message (order in scope item 4) is kept, above them. With a readable session, `/session` shows
     only that session. The post-finish summary is never replaced.
   - **`Discard workout`** has the accessible name
     `Discard workout that can't be read`, plus `, <i> of <n>` when there is
     more than one, so it differs from a readable session's button. It opens
     `ConfirmDialog` with `Discard this workout that can't be read? Its data
     will be lost and can't be recovered. Exercise defaults stay as they
     are.` and `Discard` / `Cancel`, with initial focus on `Cancel`.
     - `Discard` deletes one record by its **stored primary key**, unchanged
       and never converted to a string, in a transaction over
       `workout_sessions` that first checks that the record still exists, is
       still in progress and is still unreadable. If not, nothing is
       deleted, the dialog closes and the screen follows the database.
     - There is no write-back, no history, no expiry notice and no exercise
       or workout change. On success, Home is shown (opened if on
       `/session`).
     - A failure keeps the record and shows the existing
       `Couldn't discard the workout. Try again.`
   - **Starting** is checked inside the start transaction, before the
     workout checks: `Another workout in progress can't be read. Discard it
     above before starting this one.`, shown on the row like its other
     messages. It is not logged as a failure.
   - **Expiry** skips unreadable records, writes no notice for them, and
     still expires a readable one.
   - **Logging.** One `warn` line through `logEvent`, `Workout in progress
     can't be read`, at most once per app run (page load) for each record,
     shared by Home, `/session`, Start and the expiry check. It holds the
     schema issue paths only, never stored values. Skipping at expiry logs
     nothing else. A real transaction failure is still logged as in scope
     item 9.
   - **Release.** While any in-progress record exists, readable or not, the
     update banner stays suppressed and the delete blocks stay (they read
     the record's own fields). Once the last one is discarded, the banner
     can appear and the blocks lift with no restart.
10. **Interaction with the other features' contracts.**
   - The update banner is suppressed while the session is in progress and
     reappears after finish, discard or expiry with no restart
     (`pwa-offline-shell`; nothing to build here beyond writing `status`
     correctly).
   - Deleting an exercise used by the session is blocked
     (`exercise-management`, via `exerciseIds`). Deleting the session's
     workout is blocked (`workout-management`, via `workoutId`). Both
     messages tell the developer to finish or discard the workout, which
     this feature now makes possible.
   - Editing an exercise during the session is allowed and does not change
     the session's snapshots or values. At finish, the up-only rule
     (scope item 8) compares the session result with the exercise's
     **current** defaults, including any edited during the session. Only
     rest always takes the value used (when a set is done). The edited name
     is kept.
   - Editing the workout during the session changes nothing in the session.
11. **Pure logic in `/lib`, thin hooks in `/hooks`** (architecture 3). This
    covers the session schema, building a session from a workout and its
    exercises, every edit operation (set field, done flags and their
    auto-rule, add or remove a set, rest), parsing and validating set
    inputs (reusing the exercise parsers rather than copying them), which
    drafts to save and in what order, which message `/session` shows with no
    session in progress, `computeUpdatedDefaults`, the finish preconditions and confirmation
    text, the post-finish summary lines, the expiry rule and its outcome
    (finish or discard), the expiry notice texts, and the date formats.
    Every function that needs the time takes `now` as a parameter. The UI
    reuses `ScreenNav`, `TextField`, `MinutesSecondsField`, `FieldError`,
    `ConfirmDialog`, `useLiveQuery`, `styles/controls.ts` and the
    formatting helpers.

## Out of scope
Boundaries with other backlog features (Herald's minimum-scope calls,
confirmed at Herald's Checkpoint):
- **`rest-timer`** owns the countdown and everything about it: the beep,
  Wake Lock, whether the timer starts automatically when a set is marked
  done, what a rest of 0 does, and whether a running timer survives a
  reload. This feature only supplies each entry's current `restSec` and
  the `Done` checkbox the timer may hook into. `rest-timer` may add its
  controls to `/session`, and may add an optional field to the session
  record (for example `restEndsAt`) as an additive change. It must not
  change the meaning of any field in scope item 1.
- **`workout-history`** owns every view of finished sessions: the list,
  the detail, Home's "recent sessions" (architecture 3), how sets that were
  not marked done are shown, and any "last time you did this" view. It
  reads finished records exactly as scope item 1 defines them, and it may
  link the post-finish summary to the new history entry once it exists.
  This feature writes no history screen.
- **`data-export-import`** decides whether an in-progress session is
  exported (architecture 4.5 currently says yes) and what an import does to
  a session in progress (it replaces `workout_sessions`, so the running
  session would vanish). It validates imported sessions with this
  feature's schema. A malformed **exercise** record can block finishing and
  expiring a session that uses it (Edge cases below say when); preventing
  or handling that is deferred to `data-export-import`.
- **`exercise-management`** keeps owning the exercise schema and its
  ranges. This feature changes it in one way only: the `-0` normalisation
  in scope item 1.
- **`workout-management`** keeps owning the workout screens. No `Start`
  button is added to `/workouts` or `/workouts/edit` (Open question 9).

Decided by the developer (Quest Brief and this feature's instructions):
- Notifications, vibration, or any signal outside the screen.
- Load units other than kg, and rest in any unit other than seconds.
- Per-workout defaults. Defaults stay global on the exercise.

Minimum-scope calls for this iteration (Herald's own):
- Repairing, viewing, exporting or partly recovering an unreadable
  in-progress record (scope item 9a only keeps or discards it).
- Malformed **finished** records. How they are shown is `workout-history`'s
  call, and whether an import accepts them is `data-export-import`'s.
- More than one session in progress at a time (Open question 4).
- Adding or removing exercises during a session, or reordering them.
- Removing a set from the middle (only the last set can be removed).
- An elapsed-time clock, total volume, personal-record badges, or any
  statistics on the session screen.
- Notes on a set, an exercise or a session.
- Editing or deleting a session after it is finished (history is
  read-only here).
- An "undo" after `Discard` or `Finish`.
- Starting a session without a workout (an ad-hoc session).

## Acceptance criteria
"Device" means Chrome on the developer's Android phone, in the installed
app. Criteria marked *(test)* are verified by Sentinel's automated tests
rather than on the device.

**Starting**
1. With no session in progress, Home shows `Start a workout` with every
   workout A-Z, each with its summary and a `Start` button whose accessible
   name is `Start, <workout name>`. With no workouts it shows
   `No workouts yet.` and a `New workout` link. *(test)*
2. Starting `Push day` (`Bench press`: load-based, 10 kg x 10 reps, rest
   90, `plannedSets` 3; `Running`: duration-based, 30:00, rest 60,
   `plannedSets` 2) opens `/session` and stores one record with
   `status: "in-progress"`, the workout's `workoutId` and `workoutName`, a
   `startedAt` equal to the injected clock, no `finishedAt`, `exerciseIds`
   `[benchId, runningId]`, and two entries in workout order. `Bench press`
   has 3 sets `{ kind: "load", loadKg: 10, reps: 10, done: false }`, each
   with its own UUID, plus `restSec` 90, `plannedSets` 3 and `done: false`.
   `Running` has 2 sets of `durationSec` 1800, `restSec` 60 and
   `plannedSets` 2. *(test for the stored shape)*
3. Tapping `Start` while a session is in progress creates nothing and opens
   the existing `/session`. Two `Start` taps in a row create one session.
   *(test)*
4. Starting a workout with a dangling `exerciseId` creates nothing and shows
   `This workout has a missing exercise. Edit the workout before starting
   it.` Starting a workout deleted in another window creates nothing and
   shows `This workout no longer exists.` *(test)*

**Working through it**
5. On `/session`, changing `Bench press` set 3 to load `12` and reps `8`
   stores exactly those values on that set only. Typing `12,5` stores 12.5.
   Changing `Running` set 2 to 25 min 0 s stores `durationSec` 1500.
   Changing `Bench press` rest to `120` stores `restSec` 120. Each value is
   stored when its field loses focus, with no `Save` button. *(test)*
5a. While `12` is typed into a focused load field, the record keeps the old
    value after each keystroke. Leaving the field stores 12 in one write.
    Moving from `Minutes` to `Seconds` of the same set writes nothing, and
    leaving both stores one duration. Entering and leaving a field without
    typing writes nothing. *(test for load, reps, duration and rest)*
5b. With `12` typed and the field still focused, going to the background
    stores 12 and keeps the text. With only `1` typed, it stores 1. With
    invalid text, it stores nothing and keeps the text and message.
    *(test)*
5c. With a valid draft pending, each of `Done` (check and uncheck), `Mark
    exercise done`, `Mark exercise not done`, `Add set` and `Remove last
    set` saves the draft first and then applies: `Add set` after typing
    `12` in the last set copies 12. A draft in another row is saved too. If
    the draft's save fails, the action does not happen and
    `Couldn't save your last change. Try again.` is shown. An invalid draft
    does not block the action and keeps its text. *(test for every action)*
5d. A draft whose save failed keeps its text after losing focus, with the
    save-failed message. With two unsaved fields, saving one keeps the
    message; saving both removes it. Each save point of scope item 7 retries
    a failed draft. *(test)*
5e. Leaving `/session` by the `Home` link or browser back with a valid draft
    stores it, and `Resume` shows it. An invalid draft is not stored. A
    failed save does not block leaving and logs one error line. *(test)*
5f. When the session shown is replaced by another (finished or discarded in
    another window and a new one started, even of the same workout), no
    draft, error, save or finish message, or finish dialog of the first is
    shown, and nothing from it is written to the second. *(test)*
5g. A save or action on a session finished or discarded in another window,
    with the live update held back, writes nothing and straight away shows
    `This workout was already finished or discarded in another window.`,
    `Your last change wasn't saved.` and a `Home` link. *(test)*
5h. When a set is removed (here or in another window), its draft and error
    go with it, and neither blocks `Finish`. *(test)*
6. Each invalid input stores nothing, also after losing focus, keeps its
   text, and shows its message below the field,
   with `aria-invalid="true"`, using the exact texts of scope item 7: load
   empty, `abc`, `-1`, `500.25`, `10.1`; reps empty, `0`, `101`, `8.5`;
   duration both empty, 0:00, 240:01, seconds `60`, minutes `1.5`; rest
   empty, `90.5`, `1:30`, `-1`, `1801`. After a reload the field shows the
   last stored value. The boundary values (load 0 and 500, reps 1 and 100,
   duration 0:01 and 4:00:00, rest 0 and 1800) are stored on leaving the
   field. *(test for every value)*
7. Checking `Done` on all three `Bench press` sets marks the entry done and
   shows `3 of 3 sets done` and the `Done` marker. Unchecking one makes the
   entry not done. `Mark exercise done` with one set done marks the entry
   done and leaves every set's `done` unchanged. *(test)*
8. `Add set` on `Bench press` (last set 12 kg x 8) appends set 4 at
   12 kg x 8, not done. At 20 sets `Add set` is unavailable, stays focused,
   does nothing when tapped, and the hint `An exercise can have at most 20
   sets.` is shown. `Remove last set` removes set 4. With one set left it is
   unavailable and does nothing. *(test)*
9. Close the installed app from Android's recent apps mid-session, then
   reopen it on the same day. Home shows `Workout in progress` with the workout name and
   `Started <date>, <time>`. `Resume` opens `/session` with every value,
   done mark, added set and rest change made before closing, including a
   valid value still being typed when the app went to the background. A
   normal reload of `/session` keeps every value whose field had lost focus.

**Discarding**
10. `Discard workout` (from `/session` and from Home) shows the
    confirmation text of scope item 7 with focus on `Cancel`. `Cancel`
    changes nothing. `Discard` deletes the session record, opens Home
    (which shows `Start a workout` again), and leaves every exercise record
    byte-for-byte unchanged. *(test)*
10a. Discarding on `/session` with a valid, invalid or failed draft deletes
     the record, stores nothing afterwards and shows no save-failed or
     "already finished" message. `Cancel` keeps the drafts and their
     messages. *(test)*
10b. After a successful `Discard` on Home, focus is on the
     `Start a workout` heading. If another session section remains (readable
     or unreadable), focus is on the first one's heading. *(test)*

**Finishing and write-back**
11. Finishing with a field still invalid does not finish, changes no
    exercise, never writes the invalid draft, moves focus to that field and
    shows `Fix the highlighted fields before finishing.`. Finishing with no
    set done does not finish, changes no exercise and shows `Mark at least
    one set done, or discard the workout.` In both cases valid drafts are
    saved first. *(test)*
11a. `Finish workout` with a valid draft pending saves it before the
     preconditions, and the finished record and new defaults use it. *(test)*
11b. With a draft whose save failed, `Finish workout` retries it. If that
     succeeds, the dialog opens and the finish uses the new value. If it
     fails, no dialog opens, the session stays in progress with no exercise
     changed, the draft is kept, and `Couldn't save your last change. Try
     again.` is shown next to the button. A draft that becomes pending while
     the dialog is open is treated the same way on confirming. *(test)*
12. With `Bench press` sets 10 kg x 10, 10 kg x 10 and 12 kg x 8 all done,
    rest changed to 120, and `Running` sets 30:00 and 25:00 both done,
    `Finish` then `Finish` in the dialog stores the session with
    `status: "finished"` and a `finishedAt`. `Bench press` (default
    10 kg x 10) gets `defaultLoadKg` 12, `defaultReps` 8 (the reps of the
    heaviest done set) and `defaultRestSec` 120. `Running` (default 30:00)
    gets `defaultDurationSec` 1800 and `defaultRestSec` 60. Both exercises
    keep their `name`, `id` and `createdAt`. The workout record is unchanged,
    `plannedSets` included. *(test)*
13. Sets not marked done never count. With `Bench press` sets 10 kg x 10
    (done), 10 kg x 10 (done) and 20 kg x 12 (not done), the new defaults
    are 10 kg x 10. The dialog adds `1 set is not marked done and won't
    count.`, and the stored session keeps the third set with `done: false`.
    An entry with no done set leaves its exercise unchanged, rest included,
    even if its rest was edited. *(test)*
14. Load, reps and duration only go up; rest follows the session. Starting
    from a default of 20 kg x 10, rest 90 *(test for every row)*:

    | Done sets | Session rest | New defaults |
    |---|---|---|
    | 15 kg x 6 | 60 | 20 kg x 10, rest 60 (lower load: load and reps unchanged) |
    | 20 kg x 12, 15 kg x 15 | 90 | 20 kg x 12, rest 90 (equal load: higher reps) |
    | 20 kg x 8 | 90 | 20 kg x 10, rest 90 (equal load: reps not lowered) |
    | 22.5 kg x 6, 20 kg x 12 | 120 | 22.5 kg x 6, rest 120 (higher load: its reps, even if lower) |
    | 22.5 kg x 6, 22.5 kg x 7, 20 kg x 12 | 90 | 22.5 kg x 7, rest 90 (tie at the heaviest load: highest reps among those sets) |

    A duration-based exercise with default 30:00 whose done sets are 25:00
    and 28:00 keeps 30:00; with done sets 25:00 and 32:00 it gets 32:00.
15. `computeUpdatedDefaults` is a pure function covered for every case in
    criterion 14, plus: one done set; no done sets (everything unchanged,
    rest included); undone sets heavier or longer than every done set
    (ignored); load 0 (bodyweight); and rest taken from the entry whether
    higher or lower. Its output always passes the exercise schema. *(test)*
16. Finishing is atomic. When the exercise write fails inside the
    transaction (injected failure), the session is still `in-progress`, no
    exercise changed, and `Couldn't finish the workout. Try again.` is
    shown. Finishing a session already finished or discarded in another
    window writes nothing and shows `This workout was already finished or
    discarded in another window.` and a `Home` link straight away, with the
    live update held back. A double tap on `Finish` in the dialog finishes
    once. *(test)*
17. When an entry's exercise was deleted (seeded dangling `exerciseId`) or
    has a different kind than `measurementKind` (seeded), the finish
    succeeds, that exercise is not written, and the summary shows
    `<name>: exercise no longer exists, defaults unchanged` for the deleted
    one and `<name>: exercise type changed, defaults unchanged` for the
    other. *(test)*
17a. A seeded entry with no done set whose exercise is missing, or has a
     different kind, shows the "no longer exists" or "type changed" line,
     not `no sets done`. *(test)*
18. After `Finish`, the screen shows `Workout saved.` with focus on it and
    one line per exercise in the formats of scope item 8, then a `Home`
    link. Home then shows `Start a workout` again. *(test)*
19. Starting `Push day` again after criterion 12 pre-fills `Bench press`
    sets with 12 kg x 8 and rest 120, and `Running` sets with 30:00 and
    rest 60. This is Quest Brief criterion 2, step 6 (as amended at this
    Checkpoint), verified on the device.

**Expiry at the day change**
19a. The expiry rule is a pure function, tested with an injected clock and
     time zone *(test)*:
     - started 30 Nov 23:30 local: not expired at 30 Nov 23:59, expired at
       1 Dec 00:00;
     - started 30 Nov 00:05: not expired at 30 Nov 23:59;
     - clock set back, `now` on 29 Nov: not expired.
19b. With a session started on an earlier local date that has at least one
     done set, opening the app (launch, return to the foreground, or opening
     Home or `/session`) finishes it with no dialog. It applies the same
     write-back as criterion 12 and sets `finishedAt` to the check time.
     Home then shows `Start a workout` and the notice
     `Your "Push day" workout from 30 Nov 2026 was finished automatically
     because the day changed. Exercise defaults were updated from the sets
     marked done.` with an `OK` button. *(test)*
19c. With no done set, the same check deletes the session, changes no
     exercise, and Home shows `Your "Push day" workout from 30 Nov 2026 was
     discarded automatically because the day changed and no set was marked
     done.` *(test)*
19d. `OK` removes the notice, and `meta` no longer holds
     `sessionExpiryNotice`. The notice survives a reload until `OK` is
     tapped. It is not part of any export. *(test)*
19e. After an expiry, the update banner can appear, and the session's
     exercises and workout can be deleted again, with no restart. *(test)*
19f. If `/session` is open when the app returns to the foreground on a
     later date, it shows the notice text and a `Home` link. *(test)*
19g. An expiry whose transaction fails leaves the session in progress,
     writes no notice and logs one `console.error` line. The next check
     retries it. When two windows check at once, the session is finished
     (or deleted) exactly once. *(test)*
19h. With a valid draft whose save failed, an expiry ends the session from
     the stored values. `/session` shows the notice text, then `Your last
     change wasn't saved.`, and a `Home` link. Leaving `/session` with a
     valid draft on a later date saves it before Home's check ends the
     session. *(test)*

**Schema and contracts**
20. The session schema, called directly, rejects: an unknown `status`;
    `finished` without `finishedAt`; `in-progress` with `finishedAt`; 0 or
    31 entries; an entry with 0 or 21 sets; a set whose `kind` differs from
    its entry's `measurementKind`; `exerciseIds` that do not match the
    entries' ids and order; and out-of-range load, reps, duration, rest or
    `plannedSets`. It accepts the boundary values. *(test)*
21. `-0` is stored as `0`. The exercise schema and the session schema, called
    directly with `-0` for load, reps, duration or rest, return `0`
    (`Object.is(value, -0)` is false), and no write-back or session write
    stores `-0`. *(test)*
22. While a session is in progress, the update banner is not shown,
    deleting one of its exercises is blocked with `exercise-management`'s
    in-progress message, and deleting its workout is blocked with
    `workout-management`'s. After finish or discard, the banner can appear
    and both deletes are allowed again. *(test across the features'
    functions)*
23. Editing `Bench press` on `/exercises` during the session (name to
    `Bench press (flat)`, defaults to 15 kg x 10) changes nothing in the
    session, including its name snapshot. Finishing with a heaviest done set
    of 12 kg x 8 keeps 15 kg x 10, sets rest to the session's value, and
    keeps the name `Bench press (flat)`. *(test)*

**Edge states and Quest Brief coverage**
24. `/session` with no in-progress session and no undismissed expiry notice
    shows `No workout in progress.` and a `Home` link, and writes nothing.
    *(test)*
24a. With one seeded unreadable in-progress record, Home shows the scope
     item 9a section (exact message, no `Resume`) above `Start a workout`,
     and `/session` shows the section and a `Home` link. Neither shows a
     "Couldn't load" message, and the record is unchanged. *(test)*
24b. When the database read itself fails, Home and `/session` show their
     existing "Couldn't load" messages and no `Discard workout`. *(test)*
24c. `Discard workout` shows the exact scope item 9a dialog text with focus
     on `Cancel`. `Cancel` changes nothing. `Discard` removes only that
     record, leaves every exercise, workout, other session and `meta` entry
     unchanged, and shows Home. Starting then works. *(test)*
24d. The discard deletes nothing if, by the time it runs, the record is
     gone, finished or readable. A failed delete keeps the record and shows
     `Couldn't discard the workout. Try again.` *(test)*
24e. `Start` with only an unreadable record in progress creates nothing,
     shows `Another workout in progress can't be read. Discard it above
     before starting this one.`, and logs no start failure. *(test)*
24f. The expiry check on a later date leaves an unreadable record unchanged,
     writes no notice and logs no error. Three checks, plus opening Home and
     `/session`, log one `warn` line in total for that record, with no
     stored values in it. *(test)*
24g. With a readable and an unreadable record, whichever comes first in key
     order: Home shows both sections, `Resume` and `/session` use the
     readable one, `Start` opens it, and finish, discard and expiry of it
     work and leave the unreadable record unchanged. Discarding the
     unreadable one leaves the readable one unchanged. *(test)*
24h. Two unreadable records give two sections, with buttons named
     `Discard workout that can't be read, 1 of 2` and `..., 2 of 2`. Each
     discards only its own record. *(test)*
24i. Names that are missing, not a string, empty or over 60 code points, and
     an invalid `startedAt`, are not shown, and nothing crashes. A usable
     name and date are shown, and `<b>Legs</b>` appears as text. *(test)*
24j. A record whose `id` is the number `5` is discarded without touching one
     whose `id` is the string `"5"`. An `id` that is an empty string or any
     other non-UUID string can also be discarded. *(test)*
24k. With an unreadable record, the update banner stays suppressed and the
     existing delete blocks hold. After the last in-progress record is
     discarded, the banner can appear and the blocks lift, with no restart.
     *(test)*
24l. The section and its dialog meet criterion 27: `vitest-axe` assertions,
     touch targets and one spot check logged in `docs/accessibility.md`.
24m. Opening `/session` with no in-progress session and an undismissed
     notice, for a session that expired before the screen opened, shows the
     notice text and a `Home` link, and not `No workout in progress.`
     Dismissing it on Home (also in another window, live) makes `/session`
     show `No workout in progress.` *(test)*
24n. With no in-progress session, `/session` follows the order of scope item
     4: a notice about the session it was showing wins over the "already
     finished" message, which wins over a notice about another session.
     *(test)*
25. In airplane mode, after the app has been opened once online, the full
    flow works: start, edit sets and rest, mark done, add and remove a set,
    finish, and start again pre-filled. It also works through a cold launch,
    in-app navigation and a normal reload of `/session`, with no Console
    errors and no failed requests. This covers Quest Brief criterion 2,
    step 3 (all but the rest timer) and step 6. It also produces the
    finished record that step 5 shows once `workout-history` exists.
26. A finished session and the updated defaults are still present after the
    app is closed and the phone restarted (Quest Brief criterion 3, for
    sessions).

**Quality**
27. All new UI uses `styles/tokens.ts` values (through `styles/controls.ts`
    where a shared style exists) and meets the UX/Frontend Guild's
    accessibility baseline. That means `vitest-axe` assertions in each new
    component's tests, a Lighthouse Accessibility score of at least 90,
    labelled inputs with the accessible names of scope item 4, native
    `<button>` and checkbox elements, and touch targets of at least
    `sizing.touchTarget`. Validation and failure messages use
    `role="alert"`; `Workout saved.` uses `role="status"`. The set row
    (fields plus `Done`), `Add set` / `Remove last set` and the Home
    in-progress section are new interactive patterns. Each gets one
    screen-reader and keyboard spot check logged in `docs/accessibility.md`.
28. All UI text is in English, per the Code Style Guild's "Language" rule.
    The logic in scope item 11 lives in `/lib` and meets the Testing/QA
    Guild's `/lib` coverage and edge-case rules.

## Edge cases
- **Tab discarded while a field holds invalid text.** That text is lost.
  The field comes back with the last stored value. This is expected.
- **App killed while a field is being typed**, without going to the
  background first: only that unwritten value is lost. A partial value
  stored on going to the background is overwritten once typing is finished.
- **`Add set` or `Done` on a set with an invalid draft**: the last stored
  value is copied or marked done. `Finish` stays refused until it is fixed.
- **Malformed exercise record** (import or old data): finishing a session
  that uses it fails with `Couldn't finish the workout. Try again.`, and the
  automatic finish fails and retries (scope item 9), in two cases:
  - its `measurement` is missing or null, even for an entry with no done
    set;
  - its entry has a done set of the same kind, and a part the write-back
    does not replace is invalid (for example the name). An invalid value
    the write-back replaces (for example the rest) does not block.

  A `measurement` of any other unknown kind counts as a changed type and is
  skipped. An expiry with no done set in the whole session reads no exercise
  and is not blocked. Deferred to `data-export-import`; `Discard` still
  works.
- **Very long session.** 30 exercises x 20 sets = 600 sets in one record.
  Every write and the finish stay without visible delay on the
  device.
- **Two storva windows on `/session`.** A change appears live in the other
  window once it is saved, except in a field that has a draft there. Each
  write changes only its own field on a freshly read record, so edits to
  different fields never overwrite each other. For the same field the last
  **save** wins, including a late retry of a failed draft. Finishing in one
  window makes the other follow the order of scope item 4, normally
  `No workout in progress.`, plus `Your last change wasn't saved.` if it
  had an unsaved valid draft. A finish or edit attempted there first hits
  criteria 16 and 5g. If a new session is already shown, the screen shows
  only that one, with nothing carried over (criterion 5f).
- **Session started in another window** while Home shows `Start a workout`:
  Home switches to `Workout in progress` live, and a `Start` tap there opens
  the existing session (criterion 3).
- **Abandoned session.** A readable session left in progress expires at the
  next check on a later local date (scope item 9). It can never hold the
  update banner or the delete blocks for more than the rest of its own day
  plus however long the app stays unopened. An unreadable one holds them
  until it is discarded.
- **Unreadable record and its key.** Dexie keys the store by `id`, so a
  stored record always has one: a record with no `id` cannot exist. A key
  can still be a number, a date, an array or a non-UUID string. It is used
  only as a key, exactly as stored, and is never displayed.
- **Session becomes unreadable while `/session` is open** (an import in
  another window): the screen follows the database to scope item 9a. A save
  or finish already under way fails with its existing message and writes
  nothing.
- **Unreadable record becomes readable while its discard dialog is open**
  (a re-import or a newer app version): `Discard` deletes nothing, and the
  normal section appears.
- **Another window discards the unreadable record first:** its section
  disappears live, and a `Discard` in this window deletes nothing. A double
  tap deletes once.
- **Several readable in-progress records** (import only): the first in key
  order is used. Ending it brings up the next. This is unchanged.
- **Workout across midnight.** A session started at 23:30 and still being
  trained at 00:10 expires at the next check: a launch, a return to the
  foreground, or opening Home or `/session`. With a done set it is finished
  automatically, and the sets after midnight are not part of it. The
  developer would start a new session for those. This is the developer's
  calendar-day rule, applied as written (Open question 19).
- **Session open on screen at midnight with no check.** The app does not
  poll. While `/session` stays visible and in the foreground, it keeps
  working past midnight until the next check event. A manual `Finish` in
  that window behaves normally.
- **Device clock moved back.** A local date earlier than the start date
  does not expire the session (scope item 9). `finishedAt` can be earlier
  than `startedAt`, and the session still finishes. `workout-history` must
  not assume the order.
- **Time zone change** (travel). Dates are compared in the device's current
  time zone at the moment of the check. Moving west can delay an expiry and
  moving east can bring it forward by the offset. This is accepted.
- **Expiry while the update banner is waiting.** Once the session is
  finished or deleted, the banner appears on Home along with the expiry
  notice. They are independent.
- **Exercise deleted or kind changed before an automatic finish** (only
  possible through an import): skipped exactly as in a manual finish. The
  notice text does not list skipped exercises.
- **Load step and comma input** follow `exercise-management` (`12,5`
  accepted, `10.1` refused, `1,2.5` is `Load must be a number.`).
- **Rest 0** is valid and stored. What the timer does with it belongs to
  `rest-timer`.
- **Exercise renamed or its defaults edited mid-session**: criterion 23.
  The kind cannot be changed in the app (`exercise-management`). A
  mismatched kind only arrives through an import (criterion 17).
- **Import during a session** replaces `workout_sessions`. `/session` and
  Home follow the database live and show whatever the import left.
- **`Add set` copies the last set even if it is not done** (or has just
  been edited). It never copies from a set in the middle.
- **All sets done, then the exercise marked not done**: allowed. The
  entry's `done` is false while all sets are done, until the next set
  change re-applies the auto rule. The defaults are unaffected either way.
- **Double taps.** `Start` creates one session (criterion 3). `Finish`
  finishes once (criterion 16). `Discard` deletes once. `Add set` twice
  adds two sets, which is expected, never past 20. A double tap on a
  `Done` checkbox toggles it twice, which is expected.
- **Database blocked or still opening.** Home's session sections and
  `/session` never render before the shell's database guard reports the
  database open (`pwa-offline-shell` scope item 7).
- **Unicode and markup** in workout or exercise names (snapshots) are shown
  as plain text, with no `dangerouslySetInnerHTML`. Long names wrap.

## Known limitations
Accepted by the developer at Warden's Checkpoint and not fixed. The first,
second and fourth have an `it.fails` test, to be turned into a normal test
when fixed.
- **D1. An older rest can overwrite a newer one.** With several actions still
  queued on slow storage, a rest typed as 120, then typed back to the value
  shown (90), then `/session` left: 120 is stored.
  (`lib/db/createSessionEditor.test.ts`)
- **D2. A save that fails while a discard that also fails is running** is
  neither logged nor shown. The draft is kept and retried, but a queued
  `Add set` is dropped silently. (`lib/db/createSessionEditor.test.ts`)
- **R1.** A discard that fails is enough to drop a queued `Add set` silently.
- **D3. Two dialogs at once.** On slow storage, `Finish workout` then
  `Discard workout` opens both. Each still needs its own confirmation.
  (`components/SessionScreen.saving.test.tsx`)
- **Old value flash.** A field stored by backgrounding may briefly show the
  old value after it is left. The record is correct.
- **Summary over another session.** If another window starts a session as a
  finish commits, the summary shows over it until the screen is left.
- **R2.** Confirming `Finish` does not recheck the preconditions, so it still
  finishes if another window undid every set meanwhile.
- **R3.** Leaving the screen during a discard that then fails saves nothing.
- **R4.** The save-failed message clears if a retry of the old text succeeds
  while the field is being retyped. The new text is saved later.
- **R5.** If reading the session fails and recovers, invalid text and a failed
  leaving save are lost.

## Open questions / assumptions
Items 1-17 were settled at Herald's Checkpoint and are now **decisions**.
Items 1, 2 and 5 were changed by the developer there; the rest were confirmed
as proposed. Items 18-20 came from those changes and, like 21 and 24, have
since been confirmed by the developer.

1. **Decision (changed by the developer): reps come from the heaviest done
   set (architecture `[REVISIT: workout-session]`, Quest Brief Open question
   1).** The session result for a load-based exercise is the heaviest done
   set's load together with that set's reps. When several done sets share
   the highest load, the highest reps among them is used. So 10 kg x 10,
   10 kg x 10, 12 kg x 8 gives 12 kg x 8: a pair that was actually lifted.
   This replaces "highest reps independently of load". Herald edited
   Quest Brief criterion 2, step 6 and its Scope to match, on the
   developer's decision as relayed by the coordinator.
2. **Decision (changed by the developer): only done sets count, and
   defaults only go up.** Sets not marked done never count. An exercise
   with no done set keeps all its defaults, rest included, and finishing
   needs at least one done set. Against the current defaults:
   - load-based: a higher session load sets both load and reps from the
     session; an equal load keeps the load and takes the higher reps; a
     lower load changes neither;
   - duration-based: the higher of the current default and the longest done
     duration.

   History still stores every set with its `done` flag (scope item 8,
   criterion 14).
3. **Decision: `-0` normalisation in the schemas.** Every numeric field
   schema in `lib/domain/exercise.ts`, and the session schema, turn `-0`
   into `0`.
4. **Decision: one session in progress at a time.** Starting is refused
   (and opens the running session) while one is in progress.
5. **Decision (changed by the developer): resume, discard and expiry.**
   There is no automatic redirect on launch. Home shows `Workout in
   progress` with `Resume` and `Discard workout`, and discard is a
   permanent delete after confirmation. An in-progress session
   **expires when the device's local calendar date changes** after its
   `startedAt` date: a change of calendar day, not 24 hours (scope item 9).
   The behaviour on expiry is decision 19.
6. **Decision (save timing changed, see 22): changes are saved with no Save
   button**, invalid text is never stored, and Finish is refused while any
   field is invalid.
7. **Decision: adding and removing sets.** `Add set` (copies the last set,
   capped at 20) and `Remove last set` (at least 1 set).
8. **Decision: exercise `done`** is automatic when every set is done,
   cleared when a set is unchecked, and can be toggled by hand. It never
   affects the defaults.
9. **Decision: `Start` appears on Home only**, with no confirmation.
10. **Decision (corrected by the developer at Sentinel's Checkpoint):
    snapshots and later edits** as in scope items 2 and 10. Finishing
    compares with the exercise's current defaults, including ones edited
    during the session, under the up-only rule; only rest always takes the
    value used. This replaces "exercise edits during the session are
    overwritten by the write-back (except the name)". An exercise deleted,
    or whose kind changed, at finish time is skipped.
11. **Decision: additions to architecture 4.3's session shape**: a UUID `id`
    on every set and `plannedSets` on every entry.
12. **Decision: finished-session contract for `workout-history`**: the
    record shape of scope item 1. Undone sets are kept. `finishedAt` is not
    guaranteed to be after `startedAt`.
13. **Decision: boundary with `rest-timer`** as in Out of scope.
14. **Decision: post-finish feedback** is the in-memory `Workout saved.`
    summary on `/session`.
15. **Decision: date format** `Started 30 Nov 2026, 18:05` (device-local
    time, 24-hour clock, English month abbreviations, pure `/lib`
    formatter).
16. **Decision: no Dexie schema change.** An index would be a `version(2)`
    with an upgrade test, raised at Artificer's Checkpoint.
17. **Quest Brief coverage.** Fully covers criterion 2, step 3 (except the
    rest timer) and step 6 (as amended), and criterion 3 for sessions.
    Produces the data for step 5, which `workout-history` displays.
18. **Decision (confirmed by the developer): rest always takes the value used**, up or down. The
    up-only rule covers performance (load, reps, duration). Rest is a
    preference, so `defaultRestSec` becomes the entry's `restSec` at finish
    whenever the exercise has at least one done set. Alternative: apply the
    up-only rule to rest as well.
19. **Decision (confirmed by the developer): what expiry does** (scope item 9).
    - With at least one done set, the session is finished automatically
      through the normal finish path (history plus write-back, `finishedAt`
      = the check time). With none, it is deleted like `Discard`.
    - It is checked at launch, on return to the foreground, and when Home or
      `/session` opens. It is not checked on a timer.
    - A one-time notice (exact texts in scope item 9) is kept in `meta`
      until `OK`.
    - A local date earlier than the start date (clock set back) never
      expires a session.
    - Consequence to confirm: a workout trained across midnight is
      auto-finished at the next check after 00:00 (Edge cases).
      Alternative: expire only at a later local date *and* after some idle
      time (for example 3 hours without a change). That would need a
      `lastChangedAt` field, which the record does not have today.
20. **Decision (confirmed by the developer): the expiry notice lives in `meta`**
    (`sessionExpiryNotice`). It is device-local, never exported, and never
    replaced by an import, consistent with architecture 4.3's `meta` rules.
21. **Decision (confirmed by the developer): an unreadable in-progress
    record** (scope item 9a, criteria 24a-24l). The developer
    approved fixing the finding at Sentinel's Checkpoint but did not specify
    the behaviour. Proposed:
    - It is kept until the developer discards it, and never expires. It may
      be the only copy of the data. Consequence: until then it keeps
      suppressing the update banner, even for an update that could read it.
    - Home and `/session` explain it and offer `Discard workout`, which
      deletes by stored key after re-checking that it is in progress and
      still unreadable. The "still unreadable" check is Herald's addition,
      so that data that has become usable is not lost.
    - `Start` stays visible but is refused with a message. Alternative:
      hide the list.
    - A readable session stays fully usable alongside it.
    - One `warn` line per record per app run.

    Alternatives: discard automatically on expiry (loses data), or ignore
    unreadable records for Start, the banner and the delete blocks.
22. **Decision (developer, after Warden's review, 1a): when typed values are
    saved.** On losing focus, on marking a set `Done`, on `Finish`, and on
    going to the background; not on each keystroke. Invalid drafts are never
    written. Checkbox and set actions stay immediate, after pending drafts.
    Losing the last unwritten value in a forced kill, and storing a partial
    value on going to the background, are accepted. This replaces "a valid
    field value is written as soon as it is made".
23. **Decision (developer, after Warden's review, 2a): the undismissed expiry
    notice on `/session`** replaces `No workout in progress.`, even if the
    session expired before the screen opened. Also accepted: in the finish
    summary, a missing or type-changed exercise takes precedence over no
    sets done; and a malformed exercise record blocking finish or expiry is
    deferred to `data-export-import`.
24. **Decisions (confirmed by the developer): what the developer had not
    decided** (Herald's proposals):
    - a. Before an action, **all** valid drafts of the session are saved,
      not only those of that row. Alternative: only that set's or entry's.
    - b. `Minutes` and `Seconds` are one field: moving between them does not
      save.
    - c. An invalid draft does not block `Done` or set actions. Alternative:
      refuse `Done` on a set with an invalid field.
    - d. `Discard` is the exception to "save first": it drops drafts and is
      never blocked by a failed save. Otherwise a failing save could trap
      the developer in the session.
    - e. Leaving the screen saves but never waits. A failed save there is
      logged and lost. Alternative: block leaving until it is saved.
    - f. Expiry does not wait for or retry drafts. `Your last change wasn't
      saved.` is a new text, shown when an ended session had an unsaved
      valid draft or a refused edit. Alternative: retry before expiring.
    - g. The order of messages on `/session` (scope item 4). Once another
      session is shown, the ended one's message is not carried over, so
      that message can be missed if a new session starts at once.
    - h. A removed set's draft goes with it, with no message.
    - i. One save-failed message for the screen, not one per field.
      Alternative: also mark each unsaved field.
    - j. After `Discard` on Home, focus goes to the heading of the first
      session section shown. Alternative: the first `Start` button (it would
      put a one-tap action under focus).
