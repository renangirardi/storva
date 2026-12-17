# Feature Brief: finish-keeps-rest-default

> Status: approved at the Herald Checkpoint 2026-12-17.

## Context
Written by Herald (Feature Brief Mode) during `/quest-forge finish-keeps-rest-default`.
Backlog entry: `docs/feature-backlog.md`, **finish-keeps-rest-default**, from
`session-rest-read-only` open question 2. At that Checkpoint the developer decided that rest is
edited only in Edit exercise, never during the session. So the session's rest always equals the
exercise's rest at start. Finish's rule "rest time: the value used in the session" can then only
undo a rest change made in Edit exercise while the session is in progress. The developer asked
for this to change: Finish stops writing `defaultRestSec`, except to repair a stored value that
fails the schema (open question 2). Load, reps and duration keep their up-only rules.

This changes behavior that `workout-session` (`done`) defined: scope item 8 ("both kinds"),
criteria 12, 14, 15 and 23, and Open question 18. The last sentence of its Edge case "Malformed
exercise record" still holds (criterion 6). It also amends the Quest Brief (open question 1).

What exists today (verified in code, 2026-12-17):
- `lib/domain/computeUpdatedDefaults.ts` returns
  `{ status: "updated", defaults: { measurement: next, defaultRestSec: entry.restSec } }` for an
  entry with at least one done set. It returns `no-done-sets` or `kind-changed` otherwise, and
  then nothing is written.
- `lib/db/finishSessionRecord.ts` merges those defaults into the stored exercise and validates
  the whole record with `exerciseSchema.parse`. It then writes `measurement` and
  `defaultRestSec` and returns the outcome `{ status: "updated", defaults }`.
  `formatFinishSummaryLine` turns that outcome into the `Workout saved.` line, for example
  `Bench press: 12 kg x 8 reps · rest 120s`.
- `finishSessionRecord` is shared by `Finish` (`lib/db/finishWorkoutSession.ts`) and by automatic
  expiry (`lib/db/expireWorkoutSession.ts`, `finishedBy: "expiry"`). Both write rest today.
- History reads rest from the finished session record, not from the exercise.
  `lib/domain/formatHistoryEntry.ts` shows `formatRestSeconds(entry.restSec)`. Finish never
  changes `exercises[].restSec`.
- Today the session rest overwrites a stored `defaultRestSec` that fails the schema. So a bad
  rest does not block Finish (`workout-session` Edge case "Malformed exercise record"). No test
  covers this.

Modules it likely touches (`docs/codemap.md`, `workout-session` row):
`lib/domain/computeUpdatedDefaults.ts`, `lib/db/finishSessionRecord.ts`, and the tests in
Acceptance criterion 8. No screen, hook, schema or Dexie change.

## Scope
1. **Finish leaves the rest alone.** When an entry has at least one done set,
   `computeUpdatedDefaults` returns the exercise's own current `defaultRestSec` and does not
   use `entry.restSec`. Load, reps and duration follow the same rules as today.
2. **The write-back writes only `measurement`, unless the stored rest is bad.**
   `finishSessionRecord` still validates the merged record with `exerciseSchema`. When the
   stored `defaultRestSec` passes the schema, it writes `measurement` alone, never
   `defaultRestSec`. When the stored `defaultRestSec` fails the schema, and only then, it
   writes the session entry's `restSec` as `defaultRestSec` too, as a repair (criterion 6).
   Name, id and `createdAt` are still not written. `updatedAt` behaves as today.
3. **The same rule for Finish and expiry.** Both go through `finishSessionRecord`, so neither
   writes a valid `defaultRestSec`, and both repair a bad one.
4. **The summary line shows the rest the next session will start with.** The `updated`
   outcome keeps its shape `{ measurement, defaultRestSec }`. Its `defaultRestSec` is the
   exercise's stored value after the finish. That includes a value changed in Edit exercise
   during the session. `formatFinishSummaryLine` does not change.
5. **History is unchanged.** It keeps showing the rest stored in the session's entry, the
   rest used in that session.
6. **Nothing persisted changes shape.** No Dexie version, no migration, and no change to
   `exerciseSchema`, `workoutSessionSchema`, the `ExerciseDefaults` type or the backup format.
   Edit exercise is now the only screen that changes a valid `defaultRestSec`. Import still
   replaces it along with all other data.

## Out of scope
- Any change to the load, reps or duration rules, or to entries with no done set, a deleted
  exercise or a changed type. All of these behave as today.
- Editing rest during the session. `session-rest-read-only` removed it, and it stays removed.
- Rewording or removing `rest Ns` in the `Workout saved.` line (open question 3).
- Skipping an exercise whose stored record fails the schema at Finish, or repairing any field
  other than `defaultRestSec`. `unreadable-exercise-at-finish` (`planned`) covers skipping.
- Editing the `workout-session` or `session-rest-read-only` Briefs. Like earlier changes, this
  Brief records which of their criteria it changes.
- Editing the Quest Brief here. Open question 1 proposes the wording for the Checkpoint.

## Acceptance criteria
The fixture is `Push day` (`testing/sessionFixtures.ts`): `Bench press` is load-based at
10 kg x 10 with rest 90, and `Running` is duration-based at 30:00 with rest 60.

1. **Finish keeps the default rest. This changes `workout-session` criterion 12.** Bench
   press's session entry is stored with `restSec` 120. A session record can still hold this
   value, for example one started before `session-rest-read-only`. Its sets 10 kg x 10,
   10 kg x 10 and 12 kg x 8 are all done. Running's sets 30:00 and 25:00 are done. After
   `Finish` and then `Finish` in the dialog:
   - `Bench press` has `measurement` 12 kg x 8 and `defaultRestSec` 90, not 120;
   - `Running` has `defaultDurationSec` 1800 and `defaultRestSec` 60;
   - the returned outcomes carry `defaultRestSec` 90 and 60;
   - the summary line reads `Bench press: 12 kg x 8 reps · rest 90s`;
   - the stored session entry keeps `restSec` 120;
   - the history entry for that session shows `rest 120s` for Bench press. *(test)*
2. **A rest changed in Edit exercise during the session survives Finish. This changes
   `workout-session` criterion 23, "sets rest to the session's value".** Start `Push day`, so
   Bench press's entry has `restSec` 90. While the session is in progress, save Bench press in
   Edit exercise with rest 45 and nothing else changed. Mark a 12 kg x 8 set done and finish.
   - `Bench press` has `defaultRestSec` 45 and `measurement` 12 kg x 8.
   - The summary line reads `Bench press: 12 kg x 8 reps · rest 45s`.
   - History shows `rest 90s` for that session.
   - The session screen showed `Rest 90s` until Finish. *(test)*
3. **The pure rule. This changes `workout-session` criteria 14 and 15.** Start from
   20 kg x 10, rest 90. `computeUpdatedDefaults` returns `defaultRestSec` 90 for every row of
   criterion 14's table, whatever the session rest (60, 90 or 120). Load and reps are as in
   that table. It also returns the exercise's rest when the entry's rest is higher (180),
   lower (30) or 0. A duration exercise with rest 60 and an entry rest of 15 keeps 60. Its
   output still passes `exerciseInputSchema`, and it still does not change its inputs.
   *(test)*
4. **Expiry keeps the default rest too.** Use the session from criterion 1's Bench press part:
   `restSec` 120, done sets 10 kg x 10 and 12 kg x 8. Expire it on the next day. The session
   is `finished` with `finishedBy: "expiry"`. `Bench press` has 12 kg x 8 and
   `defaultRestSec` 90. `Running`, with no done set, is unchanged. *(test)*
5. **Only `measurement` is written when the stored rest is valid.** Use criterion 1's
   session, whose stored rest 90 is valid. After Finish, the stored `Bench press` record
   equals the record before Finish, except for `measurement` and `updatedAt`. Name, id,
   `createdAt` and `defaultRestSec` are unchanged. *(test)*
6. **A stored rest that fails the schema is repaired with the session's rest and does not
   block Finish or expiry. This keeps the last sentence of `workout-session` Edge case
   "Malformed exercise record".** Start `Push day`, so Bench press's entry has `restSec` 90.
   Then set the stored `Bench press` record to `defaultRestSec: -5`, otherwise valid. Mark a
   12 kg x 8 set done. After `Finish` then `Finish` in the dialog:
   - the session is `finished`, and `Couldn't finish the workout. Try again.` is not shown;
   - `Bench press` has `measurement` 12 kg x 8 and `defaultRestSec` 90, and the stored
     record passes `exerciseSchema`;
   - the summary line reads `Bench press: 12 kg x 8 reps · rest 90s`.

   Stored rests of 1801 and 1.5 are repaired to 90 the same way. The same -5 session, expired
   on the next day, is `finished` with `finishedBy: "expiry"` and the same `Bench press`
   record. A valid stored rest is never written: criteria 2 and 5 cover it. *(test)*
7. **Nothing persisted changes shape.** The Dexie version and the stores are unchanged.
   `exerciseSchema`, `workoutSessionSchema`, `ExerciseDefaults` and `EntryFinishOutcome` are
   unchanged. No upgrade or migration code is added. *(review)*
8. **Existing tests that change. Each one changes because of criteria 1-4. Nothing else
   changes.** Criterion 6 keeps today's behavior and no existing test stores a bad rest
   before a finish, so no test changes because of it.
   - `lib/domain/computeUpdatedDefaults.test.ts`:
     - In `criterion 14: from 20 kg x 10, rest 90`, two rows change:
       - row `15 kg x 6, rest 60: lower load keeps load and reps, rest follows` now expects
         `loadDefaults(20, 10, 90)`, and its label no longer says "rest follows";
       - row `22.5 kg x 6 and 20 kg x 12, rest 120: higher load brings its own reps, even if
         lower` now expects `loadDefaults(22.5, 6, 90)`.
     - `gives Bench press 12 kg x 8 (the heaviest set's reps) and rest 120` now expects
       `loadDefaults(12, 8, 90)` and is renamed to keep rest 90.
     - `takes the entry's rest when it is %s than before` has three cases: higher, lower and
       zero. Each now expects 90, and the test is renamed to "keeps the exercise's rest".
     - `takes the duration entry's rest too` now expects 60 and is renamed the same way.
   - `lib/db/finishWorkoutSession.test.ts`:
     - `finishes the session and writes the new defaults (criterion 12)`: Bench press's
       `defaultRestSec` changes from 120 to 90.
     - `returns one outcome per entry, in session order`: Bench press's outcome
       `defaultRestSec` changes from 120 to 90.
     - `keeps a load and reps edited higher during the session, because defaults only go up,
       with the session's rest and the edited name (criterion 23)`: `defaultRestSec` changes
       from 100 to 90. "with the session's rest" and the comment "rest follows" are removed.
     - `stores a write-back that the exercise schema accepts and that has no -0
       (criterion 21)`: the session's rest -0 is no longer written. The test now asserts
       that the stored record passes `exerciseSchema` and that `defaultRestSec` is still 90,
       and its name drops "no -0".
     - `finishes a session whose only done set belongs to a fresh duration exercise`:
       Plank's `defaultRestSec` changes from 45 to 30, its own default.
   - `lib/db/expireWorkoutSession.test.ts`,
     `finishes a session with a done set through the normal finish path (criterion 19b)`:
     Bench press's `defaultRestSec` changes from 120 to 90.
   - `components/SessionScreen.rest-read-only.test.tsx`, `loads a stored rest of 120, shows
     it and times 2:00, Finish updates the default, history shows rest 120s`: the default
     changes from 120 to 90, and the name says Finish keeps the default. `Rest 120s`, `2:00`
     and the history line `rest 120s` are unchanged.
   - `lib/db/startWorkoutSession.test.ts`, `pre-fills the next start from the defaults the last
     finish wrote (criterion 19)`: Bench press's next `restSec` changes from 120 to 90 (added
     at the Artificer Checkpoint; missed in the first list).
   - Every other test passes unchanged. This includes the other rows and cases in the files
     above, the existing tests of `lib/db/finishSessionRecord.test.ts`,
     `lib/domain/formatFinishSummaryLine.test.ts`, `components/WorkoutSavedSummary.test.tsx`,
     `components/SessionScreen.test.tsx` (`finishes, shows Workout saved. ...`, where Bench
     press's session rest is already 90) and the history tests. *(test, review)*

## Edge cases
- **Entry with no done set.** Unchanged: nothing is written, rest included. This is
  `workout-session` criterion 13.
- **Rest changed in Edit exercise more than once during the session.** The last saved value
  stays. Finish uses the session's rest only to repair a stored rest that fails the schema.
- **Edit exercise saves in another tab while Finish runs.** Edit exercise saves only a valid
  rest, so Finish writes only `measurement` inside its transaction and cannot overwrite it.
- **Rest 0.** A default rest of 0 stays 0 after Finish. A session rest of 0 changes nothing.
- **A session left over from before `session-rest-read-only`** whose rest was edited during
  the session. Finish keeps the exercise's rest, and history still shows the edited rest from
  the session record.
- **Deleted exercise or changed type.** Unchanged (`missing-exercise`, `kind-changed`).
- **Stored rest outside 0-1800 or not an integer.** Finish and expiry repair it with the
  session's rest (criterion 6), as they do today. Only an entry with a done set of the same
  kind is written; with no done set, the bad rest stays, and it blocks nothing as today.
- **Stored rest and session rest both fail the schema.** A session rest that fails the
  schema makes the whole session fail `workoutSessionSchema`, so the screen shows it as
  unreadable (no Finish) and expiry does nothing, as today. `finishSessionRecord` still
  refuses and rolls back if reached, as defense in depth. A repair from a session rest of -0
  stores 0, never -0 (`workout-session` criterion 21). *(Reworded at the Warden Checkpoint.)*

## Open questions / assumptions
Resolved at the Herald Checkpoint (2026-12-17): 1, 3 and 4 at their defaults; 2 took the
alternative (repair a stored rest that fails the schema).

1. **Quest Brief amendment (approved as proposed; the orchestrator edits the Quest Brief).**
   Wording:
   - "Learn from the last session", the bullet `- **rest time**: the value used in the
     session.` becomes `- **rest time**: not changed by finishing; it changes only in the
     exercise's edit screen.` It gets an inline note naming this Checkpoint and quoting the
     old line.
   - In "Open questions / assumptions", the defaults bullet `Rest takes the value used.`
     becomes `Rest is not changed by finishing; it changes only in the exercise's edit
     screen.` with the same kind of note.
   - App criterion 2 step 6, "the rest time changed in step 3", **still holds** and needs no
     change. Step 3 now changes the rest in the edit screen before starting. That is the
     value the next session starts with, and Finish no longer overwrites it.

   Herald has not edited the Quest Brief.
2. **A stored rest that fails the schema (resolved: alternative).** Finish and expiry write
   the session's rest as a repair, and only then (criterion 6). The default, blocking Finish,
   was not chosen. This keeps today's behavior for corrupt records. The paused draft
   `unreadable-exercise-at-finish` (not approved) still holds on this point: its Context line
   "a bad value that the write-back replaces, such as the rest, does not block. It is
   overwritten." stays true, and its criterion 3 (stored `defaultRestSec: -5`, session rest
   90, stored 90 after finishing) matches criterion 6 here. Neither needs rewording for this
   reason. This Brief does not edit it.
3. **Summary line.** Default: it keeps `· rest Ns`, now showing the exercise's current rest,
   which is the rest the next session starts with. Alternative: drop rest from the
   summary. That changes `formatFinishSummaryLine` and two more tests, for a value Finish no
   longer changes.
4. **Size.** One Artificer pass: two small source files, about ten test edits and five
   criterion tests. No screen work. Nothing here would be useful on its own if split.
5. **Assumption.** The `ExerciseDefaults` type keeps `defaultRestSec` so the summary can show
   it. The implementation may read it straight from the stored exercise. Either way, the
   behavior is criteria 1-6.
