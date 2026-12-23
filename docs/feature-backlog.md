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

Resolved (`done`) entries are in `docs/feature-backlog-archive.md`.

The next four entries are slices of `malformed-record-handling`, split at its
`/quest-forge` size check (2026-12-05). The exercise slices are done:
`unreadable-exercise-at-finish`, `unreadable-exercise-list`, `unreadable-exercise-editing`
and `unreadable-exercise-in-workouts`. The three workout slices were one entry,
`unreadable-workout-records`, split on 2026-12-23; they are built in the order listed. All four
come before `data-export-import`: checking imports does not cover stored records. Repair means
delete only in this iteration, except for a damaged `muscleGroupIds` or `archivedAt`; editing a
damaged record is a later feature.

- **unreadable-workout-list** — `in-progress`
  `/workouts` lists a workout that can't be read as `Unreadable workout` with Delete, and no
  longer breaks. Home and the form's name check get readable workouts only, and a blocked exercise
  delete names the damaged workouts.
- **unreadable-workout-start** — `planned`
  Home shows unreadable workouts with Delete and correct empty states. Start checks the workout
  again in its transaction and refuses an unreadable one.
- **unreadable-workout-editing** — `planned`
  The edit route of an unreadable workout shows that state with Delete. Creating, saving and
  archiving check the stored record again, and damaged names aren't reserved.
- **unreadable-session-records** — `planned`
  A `workout_sessions` record whose `status` is neither `in-progress` nor
  `finished` shows in history as `Unreadable workout` with Delete, and an
  unreadable record with a non-string key gets a Delete action too.
- **unreadable-muscle-group-records** — `planned`
  Check `muscle_groups` records on read, so one with a missing or non-text `name` can't break
  the screens that list groups or block adding and renaming. Not a slice of the four above, but
  also before `data-export-import` (`docs/conformance.md`, row 37).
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
- **unreadable-exercise-dialog-focus** — `planned` (low priority)
  Keep focus on `/exercises` when another window deletes or repairs an unreadable exercise while
  its delete dialog is open, as `/workouts` does (`unreadable-workout-list`, Warden note 10; found
  by reading the code, not reproduced).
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
- **exercise-list-long-name-wrap** — `planned` (low priority)
  Let a long unbroken exercise name wrap in `/exercises` rows (`wrapTextStyle`),
  as `WorkoutList` and history rows already do (Warden, `ui-icons-actions-lists`).
- **test-colour-helpers-shared** — `planned` (low priority)
  Replace the local colour helpers in `UpdateBanner.test.tsx` and
  `ConfirmDialog.test.tsx` with `testing/colors.ts` (Warden F3,
  `ui-palette-refresh`). Helper moves only; no assertion changes.
- **effect-flush-other-tests** — `planned` (low priority)
  Check and flush effects in `ConfirmedDiscardButton.test.tsx`, `MuscleGroupsScreen.test.tsx`
  and `HomeSessionSection.test.tsx`, which may share the race of `intermittent-effect-tests`
  (its Feature Brief, question 3). No failure seen yet; no assertion changes.
- **matching-test-files** — `planned` (low priority)
  Give the 12 components and 9 muscle group files in `lib/` without a same-named test file one
  of their own, by adding or moving tests (`docs/conformance.md`, rows 39-40).
- **update-banner-focus-clearance** — `planned`
  Keep the sticky update banner from covering the focused control near the bottom edge, also when
  its text wraps. Confirm it in a browser first (`docs/conformance.md`, row 45).
- **scroll-test-teardown-order** — `planned` (low priority)
  Make `endScrollTest` in `testing/sessionScrollScreen.tsx` unmount the screen before removing
  `scrollIntoView` and disposing the DB, so a late scroll can't leak into the next test (Warden W4,
  `session-edit-sets-on-demand`). Teardown only; no assertion changes.


The next six entries are experience features requested on 2026-12-14.
`exercise-muscle-groups` needs `muscle-group-management`, and
`progress-dashboard` needs both.

- **blocked-screen-brand-mark** — `planned` (low priority)
  Give the blocked-database screen's `storva` heading the same brand mark as Home
  (`home-title-refresh`), keeping `DatabaseBlockedMessage.tsx` within its size baseline.
- **pre-commit-lint-format** — `planned`
  Run `eslint` and `prettier --check` on staged files before each commit (or in `pre-push`),
  so lint and format failures stop locally instead of in PR CI. See
  `process-gaps/2026-12-16-no-pre-commit-lint-or-format.md`. Add an
  `npm run check:ci` script running every CI-blocking command, which agents run before each
  Checkpoint (Testing/QA Guild, "Reporting at the Checkpoint", Guilds 0.1.50).
