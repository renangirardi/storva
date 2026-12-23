# Feature Brief: unreadable-exercise-at-finish

> Status: draft, reissued 2026-12-23. Awaiting the Herald Checkpoint. First written 2026-12-05,
> then paused for a Guildhall upgrade.

Written by Herald (Feature Brief Mode). Backlog entry: `docs/feature-backlog.md`,
**unreadable-exercise-at-finish**, the first of the four slices of `malformed-record-handling`.

## Title
Finishing with an unreadable exercise: `Finish workout` and the automatic expiry save the session
even when an exercise record fails its schema. They skip only that exercise's defaults, and
`Workout saved.` says so.

## Context
The Quest Brief's "Train" and "Learn from the last session" capabilities end with saving the
session and updating each exercise's defaults. Today one damaged exercise record (from an import,
old data or DevTools) blocks the whole finish, and an expired session fails again at every check.

**What exists today** (read in the code on 2026-12-23; no test was run):
- `lib/db/finishSessionRecord.ts` serves both Finish and expiry. For each entry it reads the
  exercise and calls `computeUpdatedDefaults`, which returns new load and reps (or duration) and
  the exercise's own rest.
- It checks the merged record (stored record plus new defaults) with `exerciseSchema`. If that
  passes, it writes `measurement` only. If not, it tries again with the session's rest. If that
  passes, it writes `measurement` and `defaultRestSec`, which repairs a bad stored rest
  (`finish-keeps-rest-default`). If that fails too, it throws.
- At the end it checks the finished session with `workoutSessionSchema`, which throws if the
  session itself holds a bad value. Any throw rolls everything back, and `/session` shows
  `Couldn't finish the workout. Try again.`
- So a damaged exercise blocks the finish in two cases:
  - `measurement` is missing or null, even for an entry with no done set;
  - the entry has a done set of the same kind, and the merged record is invalid even with the
    session's rest. Examples: an empty `name`, a stored load of 600 kg, or a `muscleGroupIds`
    that is not a list of unique UUIDs (a field added by `exercise-muscle-groups`).
- A `measurement` that is not an object, or whose `kind` is not text, shows
  `exercise type changed` today.
- `lib/domain/formatFinishSummaryLine.ts` knows four outcomes: `updated`, `no-done-sets`,
  `missing-exercise` and `kind-changed`.

Modules it likely touches (`docs/codemap.md`, `workout-session` row):
- `lib/db/finishSessionRecord.ts` and `lib/domain/formatFinishSummaryLine.ts`;
- one new pure module in `lib/domain/`, next to `computeUpdatedDefaults.ts`;
- `lib/db/logUnreadableSession.ts`, extended in place;
- the tests of each. No screen component, hook, schema, store, Dexie version or route changes.

## Scope
1. **One outcome per entry.** For each entry, in session order, the first rule that applies wins:
   1. No exercise under `exerciseId`: `missing-exercise` (unchanged).
   2. The stored `measurement` is not an object, or its `kind` is not a string:
      `unreadable-exercise`, with or without a done set.
   3. `measurement.kind` is a string other than the entry's `measurementKind`, unknown kinds
      included: `kind-changed` (unchanged).
   4. No done set: `no-done-sets` (unchanged). The record is not checked further.
   5. At least one done set: merge the new defaults, then check with `exerciseSchema`, first with
      the stored rest and then with the session's rest, as today.
      - Either check passes: write the same fields as today. The outcome is `updated`.
      - Both fail: write nothing to that exercise. The outcome is `unreadable-exercise`.
2. **The session is always finished** once every entry has an outcome, in the same single
   transaction. The other entries' defaults and the session's fields are written as today.
3. **What still fails the finish.** A database error, or a session that itself fails
   `workoutSessionSchema`, rolls everything back as today. The session is checked before any
   exercise, so a bad session is never reported as an unreadable exercise.
4. **Summary line.** `unreadable-exercise` shows exactly
   `<exerciseName>: defaults not updated, the exercise can't be read.` The name is the session
   entry's snapshot, never a value from the damaged record. Other lines and their order stay.
5. **Expiry** uses the same steps, so it ends the session on the first check. The expiry notice
   keeps its shape and text (Open question 6). An expiry with no done set still deletes the
   session without reading any exercise.
6. **Log.** Each `unreadable-exercise` outcome logs one `warn`, `Exercise can't be read`, at most
   once per exercise key per app run. The payload is `{ issuePaths }`: schema paths from the
   failed check, never stored values.

**Shared data.** `exercise-management` owns the `exercises` record and its value ranges; nothing
there changes. This slice writes to `exercises` only through the existing finish write-back and
deletes nothing. The outcome rules are pure, so `unreadable-exercise-records` can reuse them.

## Out of scope
- **`unreadable-exercise-records`** owns unreadable exercises everywhere else: `/exercises`, the
  edit route, the pickers, Start, name checks, delete blockers, and deleting one.
- **`unreadable-workout-records`** owns `workouts` records. A finish never reads the workout.
- **`unreadable-session-records`** owns `workout_sessions` records with an unknown `status` or a
  non-string key. An unreadable in-progress session keeps `workout-session` scope item 9a.
- **`unreadable-muscle-group-records`** owns `muscle_groups` records. A finish never reads them.
- **`data-export-import`** owns refusing malformed records on import.
- Editing or repairing a damaged exercise, beyond what the finish write-back already overwrites.
- Any change to the up-only rules, the rest rule or `computeUpdatedDefaults` results.
- Telling the developer on screen about an exercise skipped by an expiry (Open question 6).

## Acceptance criteria
Fixture: `Push day` (`testing/sessionFixtures.ts`), with `Bench press` (load, 10 kg x 10, rest 90)
and `Running` (duration, 30:00, rest 60). Unless stated, the session has one done set per entry:
12 kg x 8 and 40:00, with session rests 90 and 60. Damaged records are written straight to
IndexedDB, past the schemas.

1. **Finish is not blocked. This changes the `workout-session` Edge case "Malformed exercise
   record".** Damage the stored `Bench press` in one of three ways: `measurement: null`,
   `name: ""`, or `muscleGroupIds: "Peito"`. In each case, `Finish workout` then `Finish`:
   - shows `Workout saved.`, and not `Couldn't finish the workout. Try again.`;
   - stores the session with `status: "finished"` and `finishedBy: "finish"`;
   - leaves the whole stored `Bench press` record as it was, `updatedAt` included;
   - stores `defaultDurationSec` 2400 for `Running`;
   - lists `Bench press: defaults not updated, the exercise can't be read.` and then
     `Running: 40:00 · rest 60s`.
2. **Order of outcomes. Rows 2 and 3 change the same Edge case.** Unit tests of the pure rules
   cover each row, for a `Bench press` entry. Finishing with any row succeeds and does not write
   to the exercise.

   | # | Done set | Stored exercise | Text after `Bench press: ` |
   | --- | --- | --- | --- |
   | 1 | Yes | Missing | `exercise no longer exists, defaults unchanged` |
   | 2 | No | No `measurement` | `defaults not updated, the exercise can't be read.` |
   | 3 | Yes | `measurement: { kind: 7 }` | `defaults not updated, the exercise can't be read.` |
   | 4 | Yes | `measurement.kind` is `"cardio"` | `exercise type changed, defaults unchanged` |
   | 5 | No | Only `name: ""` is wrong | `no sets done, defaults unchanged` |

3. **A record the write-back can fix is still repaired.** Store `Bench press` with `measurement`
   `{ kind: "load", defaultLoadKg: 10, defaultReps: 0 }`, otherwise valid. After finishing:
   - it stores `{ kind: "load", defaultLoadKg: 12, defaultReps: 8 }` and rest 90, and
     `exerciseSchema` accepts the record;
   - the line is `Bench press: 12 kg x 8 reps · rest 90s`, and no `Exercise can't be read` is
     logged.
4. **Expiry is not blocked.** With `measurement: null` on `Bench press`, the first expiry check on
   the next local day:
   - stores the session as `finished` with `finishedBy: "expiry"`;
   - writes the notice `{ outcome: "finished", workoutName: "Push day", startedAt }`, with no
     other field;
   - updates `Running` as in criterion 1 and leaves `Bench press` as it was.

   A second check returns `not-expired` and writes nothing.
5. **Log.** Finishing with `measurement: null` logs one `warn` with the message
   `Exercise can't be read` and `issuePaths` `["measurement"]`. With `name: ""`, `issuePaths` is
   `["name"]`. The log line holds no stored value. Finishing a second session with the same
   exercise in the same app run logs nothing more; a new app run logs it once again.
6. **Everything else stays.** No existing assertion changes. In particular, these pass as they
   are:
   - a malformed session still throws a `ZodError` and writes nothing. In
     `lib/db/finishSessionRecord.test.ts`: `refuses a write-back the exercise schema would
     reject, writing nothing` and `refuses to finish and writes nothing when the stored rest and
     the session rest both fail the schema`. Neither logs `Exercise can't be read` (new check);
   - a failed write still rolls back: `atomicity (criterion 16)` in
     `lib/db/finishWorkoutSession.test.ts`, `failure (criterion 19g)` in
     `lib/db/expireWorkoutSession.test.ts`, and `shows Couldn't finish and keeps the session in
     progress when the write fails` in `components/SessionScreen.test.tsx`;
   - a bad stored rest (-5, 1801, 1.5) is still repaired to the session's 90: the rest tests in
     `lib/db/finishSessionRecord.test.ts`, `lib/db/expireWorkoutSession.restRepair.test.ts` and
     `components/SessionScreen.finishKeepsRest.test.tsx`.

## Edge cases
- **Every entry unreadable.** The session is still finished, every line is the unreadable line,
  and no exercise is written.
- **Bad number under a matching kind.** The up-only rules decide whether it is replaced:
  - stored load 600, or `"abc"`, with a done set of 12 kg: the stored value is kept, the merged
    record fails, and the exercise is skipped;
  - stored load -5 with a done set of 12 kg: replaced, so the exercise is repaired.
- **Bad rest and another bad field** (rest -5 and `name: ""`). Skipped whole. The rest is not
  repaired on its own.
- **No `muscleGroupIds`, `[]`, or an id with no group.** All valid for `exerciseSchema`, so the
  exercise is updated as today.
- **Damaged `createdAt` or `updatedAt`.** The merged record fails, so the exercise is skipped.
- **Record fixed in another window.** The transaction reads the exercise itself, so the value
  stored at that moment decides.
- **The same exercise in a later session.** Each finish decides again. Only the log remembers.
- **A `BigInt` number in the record.** Not covered. JSON can't hold one, so neither an import nor
  the app can store it.
- **After the finish.** The damaged exercise stays as it was. Until
  `unreadable-exercise-records` ships, other screens may still fail on it.

## Open questions / assumptions
1. **Confirmed by the developer. Split** into four slices: this one,
   `unreadable-exercise-records`, `unreadable-workout-records` and `unreadable-session-records`.
2. **Confirmed by the developer. Merge first, then check.** If the merged record passes, it is
   written, which repairs it. If it fails, that exercise is skipped. Still true. One detail
   changed with `finish-keeps-rest-default`: rest is written only to repair a bad stored rest.
3. **Confirmed by the developer. Summary wording:**
   `<exerciseName>: defaults not updated, the exercise can't be read.` It ends with a period,
   unlike the other lines. Kept verbatim.
4. **Confirmed by the developer. Repair is delete only** in this iteration, and the delete belongs
   to `unreadable-exercise-records`. One exception now exists outside this slice: saving
   Edit exercise replaces a malformed `muscleGroupIds` (`exercise-muscle-groups`, Edge cases).
5. **To confirm. Should a finish still fail when the session itself is malformed?**
   *Recommended: yes*, as today. The screen and the expiry already filter such sessions out, so
   this only guards against a bug. *Alternative:* finish anyway, which would store a session that
   history can't read, and change two existing tests.
6. **To confirm. Is it fine that an expiry skips an exercise without saying so on screen?**
   *Recommended: yes*, log only. `unreadable-exercise-records` will show the damaged exercise on
   `/exercises`. *Alternative:* add a line to the expiry notice, which changes its stored shape.
7. **To confirm. With no done set and an unreadable type, show the unreadable line rather than
   `no sets done`?** *Recommended: yes*, because missing and changed types already come before
   `no sets done`. *Alternative:* `no sets done` always wins when no set is done.
8. **To confirm. Should a damaged muscle group list alone also skip the defaults?** The field is
   newer than decision 2. *Recommended: yes*, since decision 2 checks the whole record.
   *Alternative:* ignore that field at finish and update the defaults anyway.
9. **Assumption (Herald).** A `measurement` that is not an object, or has a non-text `kind`, now
   shows the unreadable line instead of `exercise type changed`, because no type can be read.
   An unknown text such as `"cardio"` keeps `exercise type changed`.
10. **Size check (2026-12-23): one Artificer pass.** Six criteria, one new `/lib` module, no new
    screen. The first draft had eight; checks of existing behaviour became references to
    existing tests. Finish and expiry share one function, so neither half ships alone.
11. **Note.** The approved `workout-session` Brief still says its Edge case "Malformed exercise
    record" is deferred to `data-export-import`. Criteria 1, 2 and 4 supersede it; that Brief is
    not edited.
