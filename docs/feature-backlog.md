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

- **pwa-offline-shell** — `done`
  Make the app an installable PWA, served from Vercel, that runs fully
  offline in Chrome on Android and requests persistent storage so its
  data is not evicted. Every other feature depends on this foundation.
- **exercise-management** — `done`
  Create, edit, delete and list exercises. Each is either load-based
  (kg + reps) or duration-based (time), with global defaults (rest time
  plus load/reps or duration) that pre-fill every session using it.
- **workout-management** — `done`
  Create, edit, delete and list workouts, each built from exercises in
  the exercise library.
- **workout-session** — `done`
  Start a workout and work through it set by set, adjusting load/reps or
  duration per set and rest time per exercise. On finishing, each
  exercise's defaults move up (never down) to the heaviest done set with
  its reps, or the longest done duration, and take the rest time used.
- **rest-timer** — `planned`
  A countdown for rest intervals, pre-filled from the exercise's rest
  time, that beeps (no vibration) when it ends and keeps the screen awake
  while it runs.
- **workout-history** — `done`
  Save each finished session and list past sessions with what was
  actually done, set by set: load and reps, or duration.

The next nine entries are UI adjustments requested after manual testing
(2026-12-05). They come before every other `planned` entry, in the order
listed. The first three are slices of `ui-visual-refresh`, split at its
`/quest-forge` size check (2026-12-05); the others use their colours and
icons.

- **ui-palette-refresh** — `done`
  A warmer dark palette (warm greys, deep orange primary, one accent per area)
  on every screen. Absorbs `border-strong-token`: add `borderStrong` and use it
  for component boundaries in place of `textMuted`.
- **ui-icons-navigation** — `done`
  Add `lucide-react` (approved icon source) and a shared icon component with a
  pencil icon, and put icons on Home's main nav and on `ScreenNav` links.
- **ui-icons-actions-lists** — `done`
  Icons on action buttons (Start, Save, Add, Delete, Finish and the like) and
  on the exercise, workout and history list items.
- **session-current-exercise-focus** — `done`
  On the in-progress session screen, highlight the exercise being done (or the
  next one, when none is under way) and dim the exercises before and after it.
- **session-edit-sets-on-demand** — `done`
  Each set row on the session screen shows its values as plain text with a
  pencil button; the load/reps or minutes/seconds fields appear only once it
  is tapped. Slice of `session-edit-on-demand`, split at its `/quest-forge`
  size check (2026-12-06).
- **session-edit-rest-on-demand** — `planned`
  The same for each exercise's rest: "Rest 90s" with a pencil until tapped.
  Slice of `session-edit-on-demand`, split at its size check (2026-12-06).
- **session-scroll-to-next-exercise** — `done`
  When an exercise is marked finished, scroll the session screen to the next
  exercise automatically. Finishing a set does not scroll.
- **home-workout-exercise-count** — `done`
  Home's workout options show the number of exercises (e.g. "5 exercises")
  instead of the text listing every exercise.
- **workouts-exercise-badges** — `done`
  `/workouts` shows each workout's exercises as tags/badges instead of plain
  text, so the list is easier to scan.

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
