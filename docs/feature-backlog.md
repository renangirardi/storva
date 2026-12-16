# Feature backlog

Candidate features for this Quest, in loose one-to-two-sentence
form — not full specifications. Written by Herald in Vision Mode
during `/quest-embark`, and added to by Herald in Feature Brief
Mode whenever `/quest-forge <feature>` forges a feature that
wasn't already listed here. See the Product/Ideation Guild,
"Feature backlog format," for the full rule this file follows.

Each entry: one to two sentences, tagged with a status.

- **Status values**: `planned` (not yet forged) | `in-progress`
  (a `/quest-forge` invocation is under way) | `done`
  (implemented, tested, and reviewed).

## Entries

Slices of `rest-timer`, split at its `/quest-forge` size check (2026-12-16):

- **rest-timer-countdown** — `in-progress`
  A bar fixed to the bottom of `/session` shows the current exercise's rest as `m:ss` with one
  Start/Stop button; the countdown runs from an end time and ends in "Rest over".
- **rest-timer-beep** — `planned`
  A Web Audio beep generated in code when the countdown reaches zero in the foreground, unlocked
  by the Start tap; no vibration (Quest Brief criterion 6).
- **rest-timer-wake-lock** — `planned`
  Keep the screen awake while the countdown runs, re-requested on return to the page, with a
  visible notice when unsupported or refused (Quest Brief criterion 7).

Resolved (`done`) entries are in `docs/feature-backlog-archive.md`.

The next four entries are slices of `malformed-record-handling`, split at its
`/quest-forge` size check (2026-12-05). All four come before
`data-export-import`: checking imports does not cover stored records. Repair
means delete only in this iteration; editing a damaged record is a later
feature.

- **unreadable-exercise-at-finish** — `planned`
  Finish and expiry save the session even when an exercise record fails its
  schema, skipping only that exercise's defaults. Draft Brief paused before
  its Herald Checkpoint (`docs/conformance.md`, rows 33-34).
- **unreadable-exercise-records** — `planned`
  Every exercise read checks each record on its own: `/exercises` lists a
  failing one as unreadable with Delete, and no screen or write path crashes.
- **unreadable-workout-records** — `planned`
  The same for `workouts`: `/workouts` and Home's Start list show an
  unreadable workout with Delete, its edit route shows an unreadable state,
  and Start refuses it.
- **unreadable-session-records** — `planned`
  A `workout_sessions` record whose `status` is neither `in-progress` nor
  `finished` shows in history as `Unreadable workout` with Delete, and an
  unreadable record with a non-string key gets a Delete action too.
- **data-export-import** — `planned`
  Export all app data to a JSON file, and import such a file back
  (replacing all existing data, after confirmation), so the data
  survives a wipe or a move to a new device. Stored timestamps are UTC
  `Z` only: an import converts offset timestamps to `Z` or rejects the
  file (from `workout-history`, Sentinel D1).
- **database-close-handling** — `planned`
  Detect when the browser closes the database, for example when site data
  is cleared, so screens stop waiting on "Loading..." and say what to do.
- **session-timestamps-from-hooks** — `planned` (low priority)
  Let the database hooks set a new session's timestamps from the injected
  clock, as ADR 0001 and the `workout-session` Brief say.
- **focus-on-unavailable-controls** — `planned`
  Keep focus when `Save` or a Delete button becomes unavailable while
  focused, with a Brief first because existing tests assert `disabled`.
- **platform-level-failure-tests** — `planned` (low priority)
  Simulate storage failures through the platform API instead of Dexie
  methods, and reset the navigation fake in the `AppShell` tests.
- **service-worker-in-next-build** — `planned`
  Generate the service worker inside `next build` so the deploy works with
  Vercel's Next.js build adapter, then remove the `NEXT_ENABLE_ADAPTER=0`
  project variable that turns it off. Today `serwist build` runs after
  `next build`, but the adapter moves prerendered pages to
  `.next/server/route-cache/` and copies `public/` before `sw.js` exists
  (2026-12-04).
- **storage-persistence-investigation** — `planned`
  Find out why `/settings` keeps showing "Storage not persistent" on the
  installed app in Chrome on Android, where data survived manual tests
  (2026-12-04). Chrome grants persistence on its own heuristics, so the cause
  may be the grant, not the check.
- **exercise-list-long-name-wrap** — `planned` (low priority)
  Let a long unbroken exercise name wrap in `/exercises` rows (`wrapTextStyle`),
  as `WorkoutList` and history rows already do (Warden, `ui-icons-actions-lists`).
- **test-colour-helpers-shared** — `planned` (low priority)
  Replace the local colour helpers in `UpdateBanner.test.tsx` and
  `ConfirmDialog.test.tsx` with `testing/colors.ts` (Warden F3,
  `ui-palette-refresh`). Helper moves only; no assertion changes.
- **test-timezone-restore** — `planned` (low priority)
  Restore the time zone in `lib/domain/isSessionExpired.test.ts` to the zone resolved
  before each test instead of deleting `TZ`, which leaks a zone on Windows. Setup and
  teardown only; no assertion changes.
- **scroll-test-teardown-order** — `planned` (low priority)
  Make `endScrollTest` in `testing/sessionScrollScreen.tsx` unmount the screen before removing
  `scrollIntoView` and disposing the DB, so a late scroll can't leak into the next test (Warden W4,
  `session-edit-sets-on-demand`). Teardown only; no assertion changes.

The next four entries are UI adjustments requested on 2026-12-14. They use the
icons and colours of `ui-icons-navigation` and `ui-icons-actions-lists`.

- **session-set-row-icons** — `done`
  On the in-progress session screen, each set row's Done becomes an icon button
  next to Edit, and both show their on/off state clearly (filled or outlined
  icon, or a background colour) so the user sees which is active.
- **session-exercise-actions-icons** — `done`
  On the in-progress session screen, Add set, Remove last set and Mark exercise
  done get icons and colours, like the other action buttons.
- **home-title-refresh** — `done`
  Home shows a more professional app title and drops the "Your personal,
  offline workout tracker." line.
- **workout-form-item-actions-icons** — `done`
  In the workout form (new and edit), each exercise's Move up, Move down and
  Remove become icon buttons styled like the other actions.

The next six entries are experience features requested on 2026-12-14.
`exercise-muscle-groups` needs `muscle-group-management`, and
`progress-dashboard` needs both.

- **muscle-group-management** — `planned`
  Create, edit, delete and list muscle groups in `/settings`, the list
  exercises pick their muscle groups from.
- **exercise-muscle-groups** — `planned`
  Each exercise is linked to one or more muscle groups chosen from that list.
- **progress-dashboard** — `planned`
  A dashboard with how often the user trains and the average load increase,
  in %, per muscle group, so they see how each muscle group is progressing.
- **workout-archive** — `planned`
  Archive and unarchive workouts, so old ones stop piling up in Home's Start
  list.
- **session-progress-bar** — `planned`
  A simple progress bar fixed at the top of the in-progress session screen that
  fills with colour as each set is marked done.
- **history-pagination** — `done`
  Paginate `/history`, so a long history isn't one very long screen.
- **secondary-button-border-longhands** — `planned`
  Move `secondaryButtonStyle` and `ExercisePicker`'s option style to border longhands, so a
  button that goes unavailable and back keeps its `borderStrong` outline (`SetsStepper`,
  `WorkoutForm` Add exercise, `ExercisePicker`). Escaped defect, see
  `process-gaps/2026-12-14-border-shorthand-with-unavailable-style.md`.
- **blocked-screen-brand-mark** — `planned` (low priority)
  Give the blocked-database screen's `storva` heading the same brand mark as Home
  (`home-title-refresh`), keeping `DatabaseBlockedMessage.tsx` within its size baseline.
- **pre-commit-lint-format** — `planned`
  Run `eslint` and `prettier --check` on staged files before each commit (or in `pre-push`),
  so lint and format failures stop locally instead of in PR CI. See
  `process-gaps/2026-12-16-no-pre-commit-lint-or-format.md`.
