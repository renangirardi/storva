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
- **workout-history** — `planned`
  Save each finished session and list past sessions with what was
  actually done, set by set: load and reps, or duration.
- **data-export-import** — `planned`
  Export all app data to a JSON file, and import such a file back
  (replacing all existing data, after confirmation), so the data
  survives a wipe or a move to a new device.
  Note (deferred from `workout-session`): a malformed exercise record
  blocks finishing or expiring a session that uses it; handle it here.
