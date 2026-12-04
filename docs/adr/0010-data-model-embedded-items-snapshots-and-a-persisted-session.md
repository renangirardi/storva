# ADR 0010: Data model with embedded items, snapshots and a persisted in-progress session

## Status
Accepted

Decided by Loremaster at `/quest-embark` in `docs/architecture.md`, section 4.3, which the
developer approved at the Loremaster Checkpoint; per-set UUIDs, `plannedSets` and the write
timing were added by the `workout-management` and `workout-session` Briefs. The reasons moved
here when that file was cut to 300 lines (`/quest-adopt` upgrade to Guilds 0.1.35,
2026-12-03). The fields themselves stay in `docs/architecture.md`, section 4.3.

Confirmed by the developer at /quest-adopt, Loremaster Checkpoint, 2026-12-03 (moved; first approved
at /quest-embark).

## Context
All data lives in IndexedDB on the device (ADR 0001), with no joins and no server. History
must show what was actually done even after exercises and workouts change, a workout must
survive Android Chrome discarding a backgrounded tab, and finishing a workout updates both
history and the exercises' defaults. The model also has to leave room for backlog entries not
yet detailed.

## Decision
- **Measurement is a discriminated union on `kind`** (`"load"` or `"duration"` in v1), with
  units in field names (`Kg`, `Sec`) and durations in integer seconds. A third kind (for
  example bodyweight reps-only, or distance) is a new variant, not a redesign.
- **Workout items are an ordered array embedded in the workout record**, each with its own
  `id`, so per-item data (a note, or the same exercise twice) can be added later without
  restructuring. Embedding keeps a workout edit atomic and the export shape simple. Workouts
  are small, so a separate join store would add nothing.
- **A session's `workoutId` may dangle**: history must outlive the deletion of its workout.
- **Sessions take snapshots** (`workoutName`, and per entry `exerciseName`, `measurementKind`
  and `plannedSets`), so history shows "what was actually done" (Brief, Review) even if the
  exercise or workout is later renamed, edited or deleted.
- **Each set has its own UUID**, so an edit still lands on the right set after another window
  added or removed sets.
- **Sessions are indexed on `exerciseIds` (multiEntry) and `startedAt`.** Cheap now, and
  per-exercise history queries ("last time I did bench press", or charts later) then avoid
  scanning every session.
- **The in-progress session is persisted as it is edited**, not held only in memory: losing
  a half-finished session would break the core loop. Actions (done marks, adding and removing
  sets) are written at once. A typed value is written when its field loses focus, before any
  action, on `Finish`, when the app goes to the background and when the screen is left, not
  on each keystroke (`workout-session` scope item 7).
- **`meta` is device state**: not exported and not overwritten by import, because it
  describes this device, not the user's training data.
- **Finishing a workout is one Dexie transaction** across `workout_sessions` and `exercises`,
  so a crash can never leave history and defaults out of sync.

## Consequences
- Easier: embedded sets are right for display and atomic writes.
- Easier: a workout edit, a set edit and a finish are each atomic, and history never depends
  on records that may since have changed.
- Harder: snapshots duplicate names and kinds into every session.
- Harder: a *combined* measurement kind (for example weighted carries: load + duration)
  would need a new variant plus a migration.
- Harder: heavy cross-session analytics might later want a derived per-set store. It can be
  built from existing data without changing the source shape.
