# Feature Brief: unreadable-exercise-at-finish

> Status: draft. Herald Checkpoint not approved yet. Paused on 2026-12-05 for
> the Guildhall 0.1.40 upgrade; resume with
> `/quest-forge unreadable-exercise-at-finish`.

Written by Herald (Feature Brief Mode) during
`/quest-forge malformed-record-handling`. Herald's size check split that
feature into four slices; this file covers the first.
Backlog entry: `docs/feature-backlog.md`,
**unreadable-exercise-at-finish**. The developer approved these decisions
before drafting: the split; checking the merged record, so a fixable record
is still repaired; and the summary wording. They are recorded under "Open
questions / assumptions" as confirmed.

## Title
Finishing with an unreadable exercise: `Finish workout` and the automatic
expiry save the session even when an exercise record fails its schema. They
skip only that exercise's defaults and say so in the summary.

## Context
The Quest Brief's "Train" capability ends with saving the session and
updating each exercise's defaults. Quest Brief criterion 2 needs that to
work. Today one damaged exercise record (from an import or old data) blocks
the whole finish. A session that has expired keeps failing and retrying.
This slice fixes the finish path only. Showing unreadable records on the
other screens belongs to the later slices.

**What exists today** (`workout-session` scope item 8 and Edge case
"Malformed exercise record"):
- `lib/db/finishSessionRecord.ts` reads each entry's exercise inside the
  finish transaction. It calls `computeUpdatedDefaults`, then
  `exerciseSchema.parse` on the merged record. Then it writes only
  `measurement` and `defaultRestSec`.
- These cases throw, so nothing is written and `/session` shows
  `Couldn't finish the workout. Try again.`:
  - `measurement` is missing or null. `computeUpdatedDefaults` reads
    `measurement.kind`, even for an entry with no done set.
  - Any part the write-back does not replace is invalid, such as the name,
    on an entry with a done set. `exerciseSchema.parse` throws.
- The automatic expiry (`lib/db/expireWorkoutSession.ts`) uses the same
  steps, so it fails and retries at every check.
- Today a bad value that the write-back replaces, such as the rest, does not
  block. It is overwritten.
- Outcomes already shown in `Workout saved.`
  (`lib/domain/formatFinishSummaryLine.ts`): `updated`, `no-done-sets`,
  `missing-exercise`, `kind-changed`. Missing and type-changed take
  precedence over `no sets done`.

Modules it likely touches (`docs/codemap.md`, `workout-session` row):
- `lib/db/finishSessionRecord.ts`
- `lib/domain/computeUpdatedDefaults.ts`, or a new pure `/lib/domain`
  function next to it
- `lib/domain/formatFinishSummaryLine.ts`
- a warning log like `lib/db/logUnreadableSession.ts`
- tests next to each

No screen component changes. The new line goes through the existing
summary list in `components/SessionScreen.tsx`.

## Scope
Structural decisions come from `docs/architecture.md`. There is no new
store, no Dexie version change and no new route.

1. **Classifying an entry's exercise at finish.** For each entry in session
   order, the finish steps decide one outcome, checking in this order:
   1. **No exercise** under `exerciseId`: `missing-exercise` (unchanged).
   2. **`measurement.kind` can't be read**: `unreadable-exercise`. This
      covers a `measurement` that is missing, null or not an object, or a
      `kind` that is not a string. It applies whether or not the entry has
      a done set.
   3. **`measurement.kind` is a string other than the entry's
      `measurementKind`** (including an unknown kind such as `"cardio"`):
      `kind-changed` (unchanged).
   4. **No done set**: `no-done-sets` (unchanged). The exercise is not
      checked further and not written, so a record that fails its schema
      for any other reason still shows `no sets done`.
   5. **At least one done set**: compute the new defaults with
      `computeUpdatedDefaults`.
      - **The new defaults on their own** (`measurement`, `defaultRestSec`)
        are checked with the exercise schema's field schemas. If they fail,
        the caller passed a malformed session. That is a programming error:
        the finish throws and writes nothing, as it does today.
      - **The merged record** (the stored record plus the new defaults) is
        checked with `exerciseSchema`.
        - It passes: the two fields are written as today and the outcome is
          `updated`. A stored bad value that the write-back replaces is
          repaired this way.
        - It fails: nothing is written to that exercise, and the outcome is
          `unreadable-exercise`.
2. **The session is always finished** when every entry has an outcome. One
   or more `unreadable-exercise` outcomes never stop it. It is the same
   single transaction over `workout_sessions` and `exercises`. The other
   entries' defaults are written. `status`, `finishedAt` and `finishedBy`
   are written as today (`workout-session` scope item 8, `workout-history`
   scope item 1). A real database error still rolls everything back and
   shows `Couldn't finish the workout. Try again.`
3. **Summary line.** In `Workout saved.`, an `unreadable-exercise` outcome
   shows exactly `<exerciseName>: defaults not updated, the exercise can't
   be read.` `<exerciseName>` is the entry's `exerciseName` snapshot from
   the session, never a value from the damaged record. Lines stay in
   session order. The other lines' text, the `role="status"` and the focus
   are unchanged.
4. **Automatic expiry** uses the same steps, so a session with a done set
   expires on the first check even when an exercise is unreadable. It ends
   `status: "finished"` with `finishedBy: "expiry"`, and the expiry notice
   is written as today. The notice gets no per-exercise line (Open question
   6). An expiry with no done set still deletes the session without reading
   any exercise (unchanged).
5. **Diagnostics.** Each `unreadable-exercise` outcome logs one `warn`
   through `lib/platform/logEvent.ts` with the message `Exercise can't be
   read`. It logs at most once per exercise key per app run, like
   `logUnreadableSession`. The payload holds the schema issue paths only,
   never field values or the name. When the cause is rule 2 (`kind` can't
   be read), the paths are those of `measurement`.

**Shared data.** `exercises` belongs to `exercise-management`, which keeps
every rule about the record's shape. This slice writes to `exercises` only
in the existing finish write-back and never deletes or edits anything else.
The pure check in scope item 1 lives in `/lib/domain`, so
`unreadable-exercise-records` can reuse its "exercise fails `exerciseSchema`"
part. No value ranges change.

## Out of scope
- **`unreadable-exercise-records`** owns showing a failing exercise as
  unreadable everywhere else: `/exercises`, the edit route, the pickers,
  Start, name-uniqueness checks and delete blockers. It also owns deleting
  one. This slice only stops such a record from blocking a finish.
- **`unreadable-workout-records`** owns failing `workouts` records. A finish
  never reads the workout.
- **`unreadable-session-records`** owns `workout_sessions` records whose
  status is neither value, and unreadable records with a non-string key.
  An unreadable in-progress session is still handled by `workout-session`
  scope item 9a. Its Discard is unchanged.
- **`data-export-import`** owns refusing malformed records on import.
- Editing or repairing a damaged exercise in a form. Repair means delete
  only in this iteration, and that delete belongs to
  `unreadable-exercise-records`. The only "repair" here is the existing
  write-back overwriting fields it already writes.
- Any change to the up-only rules, the rest rule or `computeUpdatedDefaults`
  results for readable exercises.
- Telling the developer about a skipped exercise after an expiry, beyond the
  log (Open question 6).

## Acceptance criteria
Seeds are written straight to IndexedDB (`fake-indexeddb` in unit tests,
or devtools/a test hook in the browser), bypassing the schemas.

1. **Changes `workout-session` behaviour** (Edge case "Malformed exercise
   record", and scope items 8 and 9 for this case). Seed an in-progress
   `Push day` session with `Bench press` (load kind, one done set 60 kg x 8,
   `restSec` 90) and `Plank` (duration kind, one done set 45 s). Corrupt the
   stored `Bench press` record so `measurement` is `null`. `Finish workout`
   → confirm then:
   - succeeds, with no `Couldn't finish the workout. Try again.`;
   - stores the session with `status: "finished"` and
     `finishedBy: "finish"`;
   - updates `Plank`'s defaults as today;
   - leaves the stored `Bench press` record unchanged, byte for byte.

   `Workout saved.` lists `Bench press: defaults not updated, the exercise
   can't be read.` and then `Plank`'s normal updated line, in that order.
2. Same session, but the stored `Bench press` record has `name: ""` and a
   valid `measurement`. Finish gives the same result as criterion 1:
   - the session is finished;
   - `Bench press` is not written;
   - the summary line uses the snapshot name `Bench press`.
3. **A fixable record is repaired.** Same session. The stored `Bench press`
   record has `defaultRestSec: -5` and is otherwise valid (load 50 kg x 10).
   After finishing:
   - it stores `measurement` `{ kind: "load", defaultLoadKg: 60,
     defaultReps: 8 }` and `defaultRestSec` 90;
   - `exerciseSchema` accepts the stored record;
   - the summary shows the normal `updated` line;
   - no `Exercise can't be read` warning is logged.
4. **Order of outcomes.** Each case below is one entry. The finish never
   throws, and the session is always finished.

   "Unreadable" below is the exact line from scope item 3.

   | Entry | Stored exercise | Shown |
   | --- | --- | --- |
   | Has done sets | Missing | `exercise no longer exists, defaults unchanged` |
   | No done set | `measurement` missing | Unreadable |
   | Has done sets | `measurement` is `{ kind: 7 }` | Unreadable |
   | Has done sets | `measurement.kind` is `"cardio"` | `exercise type changed, defaults unchanged` |
   | No done set | Invalid `name` only | `no sets done, defaults unchanged` |

5. **The expiry is not blocked.** Seed the criterion 1 session with
   `startedAt` on the previous local day. The first expiry check (opening
   Home):
   - finishes it with `finishedBy: "expiry"`;
   - writes the expiry notice `{ outcome: "finished", ... }` as today;
   - updates `Plank`;
   - leaves `Bench press` unchanged.

   A second check does nothing more. The session appears in `/history` as
   a normal entry.
6. **Programming errors still throw.** Call `finishSessionRecord` directly
   with an in-progress session whose done load set is 600 kg (out of range)
   and a valid stored exercise. It throws a `ZodError` and writes nothing:
   the session stays in progress and the exercise is unchanged. This is the
   existing test in `lib/db/finishSessionRecord.test.ts`, which stays as is.
   A real write failure still rolls back everything and shows
   `Couldn't finish the workout. Try again.` (existing tests stay as is).
7. **Diagnostics.** In criterion 1, one `warn` with the message `Exercise
   can't be read` is logged. Its payload contains issue paths and no field
   value, and no `Bench press` text from the stored record. Finishing a
   second session with the same unreadable exercise in the same app run logs
   nothing more. Reloading and finishing again logs it once more.
8. **Pure logic and its unit tests.** The outcome decision in scope item 1
   and the new summary text are pure functions in `/lib/domain`. They have
   unit tests for every row of criterion 4, plus `updated` and the repair
   case of criterion 3. They meet the Testing/QA Guild's coverage rules for
   domain logic. `formatFinishSummaryLine` returns the exact text of scope
   item 3 for `unreadable-exercise`.

## Edge cases
- **Every entry unreadable.** The session is still finished. Every summary
  line is the unreadable line, and no exercise is written.
- **The same exercise in two sessions** (one finished, one later): each
  finish skips it independently. Nothing is cached between finishes except
  the once-per-run log.
- **Record repaired in another window during the finish.** The transaction
  reads the exercise inside it, so whatever is stored at that moment
  decides the outcome. A record fixed before the transaction gives
  `updated`.
- **`measurement` valid, but its numbers are not numbers** (for example
  `defaultLoadKg: "abc"`). With a matching kind, `computeUpdatedDefaults`
  returns defaults that either replace the bad value, and the merged record
  passes (repaired), or keep it, and the merged record fails (skipped).
  Either way the finish does not throw.
- **The write-back makes a valid record invalid.** Not possible: the new
  defaults are checked on their own first (scope item 1, step 5), and a
  valid record plus valid defaults passes `exerciseSchema`.
- **Exercise deleted and its key reused.** Not possible: keys are UUIDs
  (`exercise-management`).
- **After the finish.** The unreadable exercise stays as it was. Until
  `unreadable-exercise-records` ships, other screens may still fail on it.
  That is known and owned by that slice.

## Open questions / assumptions
1. **Confirmed by the developer. Split.** Four slices:
   `unreadable-exercise-at-finish` (this one), `unreadable-exercise-records`,
   `unreadable-workout-records` and `unreadable-session-records`.
2. **Confirmed by the developer. Merge first, then check.** The new defaults
   are merged and the whole record is checked. If it passes, it is written
   and repaired. If it fails, that exercise is skipped.
3. **Confirmed by the developer. Summary wording:**
   `<exerciseName>: defaults not updated, the exercise can't be read.` It
   ends with a period, unlike the existing lines. Kept verbatim as approved.
4. **Confirmed by the developer. Repair is delete only** in this iteration.
   Delete belongs to `unreadable-exercise-records`.
5. **Assumption (Herald), please confirm. Bad defaults are still an error.**
   When the newly computed defaults are invalid on their own (only possible
   from a malformed caller), the finish still throws and writes nothing, as
   today (criterion 6). Only a failure caused by the stored record is
   skipped. *Alternative:* skip that case too. That would change an
   existing test, which needs this Brief to say so.
6. **Open, please confirm. A skip after an expiry is silent.** The expiry
   notice shows no per-exercise lines, so a skipped exercise after an
   expiry shows only in the log. *Recommended:* accept for now.
   `unreadable-exercise-records` makes the exercise visibly unreadable on
   `/exercises`. *Alternative:* add a line to the notice, which changes the
   `sessionExpiryNotice` shape owned by `workout-session`.
7. **Assumption (Herald), please confirm. An entry with no done set and an
   unreadable `kind`** shows the unreadable line, not `no sets done`. This
   follows the existing rule that the exercise's state comes before
   `no sets done`. An entry with no done set whose record fails only
   elsewhere (for example the name) shows `no sets done`, because that
   finish reads nothing else and writes nothing (criterion 4).
8. **Assumption (Herald). Log message** `Exercise can't be read`, at most
   once per key per app run, payload issue paths only. This mirrors
   `logUnreadableSession`. Artificer may generalize that helper or add a
   sibling.
9. **Note for the orchestrator.** The `workout-session` Brief's Edge case
   "Malformed exercise record" still says "Deferred to
   `data-export-import`". Criterion 1 of this Brief supersedes it. Herald
   did not edit that approved Brief.
