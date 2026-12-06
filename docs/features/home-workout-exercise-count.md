# Feature Brief: home-workout-exercise-count

> Status: approved at Herald Checkpoint (2026-12-06); open question 1: keep as is (a).

Written by Herald (Feature Brief Mode) during `/quest-forge home-workout-exercise-count`.
Backlog entry: `docs/feature-backlog.md`, **home-workout-exercise-count**. It is one of the UI
adjustments requested after manual testing. It changes a line that `workout-session` defined
(scope item 2, criterion 1) and that `ui-icons-actions-lists` left for this feature.

## Title
Exercise count on Home's workout rows: each row of Home's `Start a workout` section shows the
workout's number of exercises (`1 exercise`, `5 exercises`) instead of the count followed by
every exercise name.

## Context
The developer's words, translated: "On the home screen, in the workout options, I don't need to
see a text with all the exercises; just the number of exercises is enough."

**What exists today:**
- `components/StartWorkoutSection.tsx` renders one `li` per workout: a name `span`, a second
  `span` (`hintTextStyle`, `wrapTextStyle`) with
  `formatWorkoutSummary(workout.items, exercisesById)`, and the `Start` button (`aria-label`
  `Start, <name>`, `start` icon, visible text `Start`).
- `lib/domain/formatWorkoutSummary.ts` returns `<n> exercise(s) · <names in order>`, with
  `Missing exercise` for an `exerciseId` not in the library, or just the count when there are
  no items. `components/WorkoutList.tsx` (`/workouts`) uses the same helper.
- A workout holds 1 to 30 items and no `exerciseId` twice (`lib/domain/workout.ts`,
  `workout-management` scope item 1). Workouts are not schema-checked when read today; that is
  `unreadable-workout-records`' job.
- The only Home test that asserts the summary text is in `components/StartWorkoutSection.test.tsx`,
  test "lists every workout A-Z with its summary and a Start button named after it
  (criterion 1)": `expect(rows[2].querySelectorAll("span")[1].textContent).toBe("2 exercises ·
  Bench press, Running")`.

**Modules this likely touches** (`docs/codemap.md`): `components/StartWorkoutSection.tsx`, its
test, and a new pure helper in `lib/domain/` with its test (plus a `docs/codemap.md` line).

## Scope
1. **Count line.** The second line of each `Start a workout` row shows only
   `<n> exercise` when n is 1 and `<n> exercises` otherwise, where n is `workout.items.length`.
   Nothing else is on that line: no `·`, no names, no planned sets.
2. **Own helper.** The text comes from a new pure function in `lib/domain/` (for example
   `formatExerciseCount(count: number): string`). Home stops calling `formatWorkoutSummary`.
   `lib/domain/formatWorkoutSummary.ts`, its test, `WorkoutList` and `/workouts` stay unchanged.
3. **Everything else on the row stays.** Name line, its wrapping, the line's muted style
   (`hintTextStyle`), the `Start` button with its icon, visible text and accessible name
   `Start, <workout name>`, row order (A-Z), and the per-row alerts.

## Out of scope
- `/workouts` and `formatWorkoutSummary`: `workouts-exercise-badges` owns them.
- Showing the exercise names anywhere new. They stay on `/workouts` and the edit screen.
- Section states: loading, `Couldn't load your workouts.`, `No workouts yet.` keep their text
  and triggers, including waiting on the exercise list (Open question 1).
- Unreadable or malformed workout records: `unreadable-workout-records`.
- Any data, schema or Start behaviour change.

## Acceptance criteria
1. A row for a workout with 2 items shows exactly `2 exercises` as its second line. *(test)*
2. A row for a workout with 1 item shows exactly `1 exercise`. *(test)*
3. The helper returns `1 exercise` for 1, `2 exercises` for 2, `30 exercises` for 30 and
   `0 exercises` for 0. *(unit test)*
4. No row in the section contains an exercise name or `·`: with `Push day` (`Bench press`,
   `Running`) seeded, neither name appears inside the `Start a workout` region. *(test)*
5. A workout whose item references an exercise deleted from the library counts that item:
   `[Bench press, <unknown id>]` shows `2 exercises`, no `Missing exercise` text in the row,
   and `Start` still shows the existing missing-exercise alert (`workout-session`
   criterion 4). *(test)*
6. The `Start` button keeps accessible name `Start, <workout name>`, visible text `Start` and
   the leading `start` icon (`ui-icons-actions-lists` criterion 2). *(existing tests, unchanged)*
7. `/workouts` rows still show `<n> exercises · <names>`: `components/WorkoutList.test.tsx` and
   `lib/domain/formatWorkoutSummary.test.ts` pass unchanged. *(existing tests)*
8. **Authorised test change.** This feature changes `workout-session` criterion 1 ("each with
   its summary") for Home's rows only: the summary becomes the exercise count. So in
   `components/StartWorkoutSection.test.tsx`, test "lists every workout A-Z with its summary
   and a Start button named after it (criterion 1)", the expected value
   `"2 exercises · Bench press, Running"` becomes `"2 exercises"`; the test title may say
   "exercise count" instead of "summary". No other existing assertion changes.
9. The section's axe check still passes. *(existing test)*
10. All new text is English (Code Style Guild, "Language"); the helper meets the Testing/QA
    Guild's `/lib` coverage rules.

## Edge cases
- **Long workout name** (up to the name limit, or one unbroken word): wraps on the name line as
  today; the count line is short and does not affect it.
- **Exercise deleted from the library:** counted as an entry (criterion 5). The row does not
  warn; the warning stays on `Start`, as today.
- **Same exercise twice:** the schema forbids it. If a stored record had it anyway, each entry
  counts (n is the number of items, not of unique exercises).
- **0 items:** not possible through the form or schema. If a stored record had an empty
  `items` array, the row shows `0 exercises`. A record with no `items` array at all, or any
  other unreadable workout, is `unreadable-workout-records`' case; this feature adds no guard
  and handles it no worse than today's code, which also reads `items`.
- **Exercise renamed while Home is open:** nothing visible changes, since names aren't shown.
- **Shared data:** nothing is stored, so there is no ownership, value range or deletion policy.
  The helper is owned by this feature; others may reuse it but not change its wording.

## Open questions / assumptions
1. **Assumption (Herald): the section still waits on the exercise list.** Home no longer shows
   names, but its loading and failure states keep depending on `useExerciseList` so no state
   changes meaning. Alternative: drop that dependency, so a failed exercise read no longer
   hides the Start list. Tell me if you prefer that; it would be a separate criterion.
2. **Decision (Herald): count items, not unique exercises.** The data model already forbids
   duplicates, so the two only differ for an invalid record.
3. **Decision (Herald): `0 exercises` for zero**, matching English plural and the existing
   `formatWorkoutSummary` behaviour, instead of a special text for a state the app can't create.
4. **Decision (Herald): no other way to see the names from Home.** The developer said the count
   is enough; `/workouts` and the edit screen still list them.
5. **Decision (Herald): a separate helper rather than reusing `formatWorkoutSummary`** or
   changing it, so `/workouts` stays byte-for-byte the same until `workouts-exercise-badges`.
