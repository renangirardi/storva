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

The next four entries are slices of `malformed-record-handling`, split at its
`/quest-forge` size check (2026-12-05). All four come before
`data-export-import`: checking imports does not cover stored records. Repair
means delete only in this iteration; editing a damaged record is a later
feature.

- **unreadable-exercise-at-finish** — `planned`
  Finish and expiry save the session even when an exercise record fails its
  schema, skipping only that exercise's defaults. Note (deferred from
  `workout-session`; moved via `data-export-import` at the /quest-adopt
  upgrade, 2026-12-03): a malformed exercise record blocks finishing or
  expiring a session that uses it.
- **unreadable-exercise-records** — `planned`
  Every exercise read checks each record on its own: `/exercises` lists a
  failing one as unreadable with Delete, and no screen or write path crashes.
- **unreadable-workout-records** — `planned`
  The same for `workouts`: `/workouts` and Home's Start list show an
  unreadable workout with Delete, its edit route shows an unreadable state,
  and Start refuses it.
- **unreadable-session-records** — `planned`
  Extended at the `workout-history` Herald Checkpoint: a `workout_sessions`
  record whose `status` is neither `in-progress` nor `finished` shows in
  history as `Unreadable workout` with the existing Delete; unreadable records
  with a non-string key get an action too. Repairing one means deleting it.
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
- **border-strong-token** — `planned`
  Add the `borderStrong` design token and use it for component boundaries
  in place of `textMuted`.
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
- **test-timezone-restore** — `planned` (low priority)
  Restore the time zone in `lib/domain/isSessionExpired.test.ts` to the zone resolved
  before each test instead of deleting `TZ`, which leaks a zone on Windows. Setup and
  teardown only; no assertion changes.
