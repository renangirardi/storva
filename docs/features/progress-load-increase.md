# Feature Brief: progress-load-increase

> Status: draft, awaiting the Herald Checkpoint (2026-12-18).

Written by Herald (Feature Brief Mode) during `/quest-forge progress-load-increase`. Backlog
entry: `docs/feature-backlog.md`, **progress-load-increase** ("Add each muscle group's average
load increase, in %, to `/progress`, reusing `progress-dashboard`'s window and group-matching
rules. Slice 2 of the 2026-12-18 split."). Slice 1, `progress-dashboard`, is done; its approved
Brief reserved this section for this slice and fixed what it must not change.

## Title
Load increase on `/progress`: a third section showing, per muscle group, the average change in
the heaviest load lifted between each exercise's first and latest workout of the last 12 weeks.

## Context
The Quest Brief's "Review" goal shows what was done; `progress-dashboard` added how often each
muscle group is trained. This slice adds whether the weights are going up, the second half of
the developer's original `progress-dashboard` request, as text and numbers only.

**What exists today:**
- `workout_sessions` (`lib/domain/workoutSession.ts`): a finished session has `startedAt` and
  `exercises[]`, each with `exerciseId`, a `measurementKind` snapshot (`load` or `duration`) and
  `sets[]`. A load set is `{ id, kind: "load", loadKg, reps, done }`, `loadKg` 0 to 500 in
  0.25 steps, `reps` 1 to 100 (`lib/domain/exercise.ts`). An exercise appears at most once per
  session (architecture 4.3).
- `lib/domain/trainingFrequency.ts` (slice 1): `FREQUENCY_WINDOW_MS` (28 × 24 h), a private
  `isInWindow` (`now − window ≤ startedAt ≤ now`), a private `compareRows` (count, then
  `compareNames`, then `id`), `computeTrainingFrequency`, and the texts in `PROGRESS_MESSAGES`.
  Groups come from each exercise's **current** `muscleGroupIds` via `exerciseMuscleGroups`.
- `lib/db/readTrainingFrequencyInputs.ts` already returns every readable finished session
  (all dates), every exercise as stored and the groups A-Z, in one read transaction;
  `hooks/useTrainingFrequency.ts` recomputes live and returns `ProgressFigures`.
- `/progress` (`components/ProgressScreen.tsx`, `components/ProgressGroupsSection.tsx`): `h1`
  `Progress`; `h2` `All workouts`; `h2` `By muscle group` with rows (count desc, ties A-Z,
  then `id`; groups at 0 hidden); then the not-counted and unreadable notes. With no readable
  finished session, only `No finished workouts yet.` (and no `h2`).
- `lib/domain/formatExerciseCount.ts`: `1 exercise`, `5 exercises` (reusable, wording fixed).

**Modules this likely touches** (`docs/codemap.md`): a new `lib/domain/loadIncrease.ts` (pure
rules and texts); `lib/domain/trainingFrequency.ts` (export the window check and the name-then-
`id` comparator, behaviour unchanged); `hooks/useTrainingFrequency.ts` (adds `load`); a new
`components/ProgressLoadSection.tsx`; `components/ProgressScreen.tsx`; `testing/` fixtures;
their tests; `docs/codemap.md`. No new reader, route, token or icon.

## Scope
1. **The rules (pure, `lib/domain/loadIncrease.ts`; owned by this feature).** A function
   `computeLoadIncrease` takes the same input as `computeTrainingFrequency` (`now`, readable
   finished sessions, exercises as stored, groups) and returns the rows below plus
   `groupsExist`.
   - **Window**: the last 12 weeks, exactly 84 × 24 h = `7 257 600 000` ms back from `now`,
     with slice 1's mechanics: dated by `startedAt`, both edges inclusive, fixed milliseconds.
     The check is slice 1's, exported and parameterised by length (e.g.
     `isStartedWithin(session, now, windowMs)`); slice 1 keeps its 28-day constant.
   - **Which sets**: done sets of kind `load` in session entries whose `measurementKind` is
     `load`. Sets not done, duration entries and in-progress sessions never count.
   - **Per exercise** (`exerciseId`): its window sessions with at least one done load set,
     ordered by `startedAt`, then session `id`. The **first** and **latest** of them each give
     their heaviest done `loadKg` (reps ignored). Change = (latest − first) ÷ first, kept
     unrounded. An exercise is **left out** when it has fewer than two such sessions, or when
     its first heaviest load is 0 kg. Sessions in between are ignored.
   - **Per muscle group**: an exercise counts toward every group its **current**
     `muscleGroupIds` holds (`exerciseMuscleGroups` semantics: absent, malformed, dangling or
     deleted-exercise means no group), with full weight in each. A group's figure is the plain
     average of its exercises' changes, × 100, **rounded once** to a whole percent, halves
     away from zero (`2.5` → `3`, `-12.5` → `-13`), computed so an exact half is never lost to
     binary rounding (for example in quarter-kilogram integers); a result of `-0` is `0`.
   - **Rows**: one per group with at least one compared exercise; a group with none has no
     row. Each row holds the group, the rounded percent and the number of compared exercises.
     Order: rounded percent, highest first; equal percents A-Z by `compareNames`, then `id`
     (slice 1's comparator, exported).
   - **Texts**: percent as `+15%`, `0%`, `-10%` (ASCII hyphen-minus); row line
     `<percent> in the last 12 weeks · <formatExerciseCount(n)>`.
2. **The hook.** `useTrainingFrequency` adds `load` (the result of `computeLoadIncrease`) to
   `ProgressFigures`, from the same read and the same `now`; every existing field is unchanged.
   No new reader, no Dexie version change, no index (`version(2)` stays).
3. **The section** (`components/ProgressLoadSection.tsx`), rendered by `ProgressScreen` after
   the not-counted note and before the unreadable note:
   - an `h2` `Load increase by muscle group`;
   - a muted paragraph: `Last 12 weeks: heaviest done set in each load exercise's first and
     latest workout, averaged per muscle group. Exercises done once, or first done at 0 kg,
     are left out.`;
   - a list of the rows in Scope item 1's order: the group's name on the first line, the row
     line on the second (same layout as `By muscle group`, `wrapTextStyle`);
   - with groups but no row: instead of the list, `No load increase to show yet. A load
     exercise needs at least two workouts in the last 12 weeks.`
4. **When the section is absent.** No readable finished session at all (slice 1 shows only
   `No finished workouts yet.`), and no muscle groups (slice 1's `By muscle group` already shows
   `No muscle groups yet.` and the link). Loading and failed states are slice 1's, unchanged.

## Out of scope
Boundaries with other backlog features:
- **`progress-dashboard`** (done) keeps its figures, row order, hiding rule, texts and notes;
  this slice only exports two helpers from its module without changing their behaviour, and
  adds its own section. The two sections use different windows and are never merged into one
  row (Open question 3).
- **`unreadable-session-records`** and **`unreadable-exercise-records`** own damaged records;
  this section uses the same readable sessions and the same `exerciseMuscleGroups` semantics,
  and adds no note of its own.
- **`data-export-import`** owns imported data; nothing here is stored.

Minimum-scope calls for this iteration (Herald's own):
- Charts or any graphic (Quest Brief: text and numbers only).
- Per-exercise figures, tapping a group to see its exercises, or a list of left-out exercises.
- Volume, reps, estimated one-rep max or any duration-based progress (Open question 1).
- A user-chosen window, calendar weeks, or week-by-week history (Open question 2).
- Outlier filtering, deload detection or weighting exercises by size.
- Any stored statistic, Dexie schema change or index; a new accent, icon or route.

## Acceptance criteria
Fixture: `now` = `2026-12-18T10:00:00.000Z`, so the 12-week window starts
`2026-09-25T10:00:00.000Z` (slice 1's 4-week window starts `2026-11-20T10:00:00.000Z`);
`fake-indexeddb` with the eleven seeded groups. Criteria 1-2 are unit tests, 3 unit tests with
the database, 4-5 component tests unless marked; "device" means Chrome on the developer's
Android phone, in the installed app. Every value below is valid for `workoutSessionSchema`.

**Worked example.** Exercises and their current groups: `Bench press` (load) → `Peito`,
`Tríceps`; `Push-up` (load) → `Peito`; `Squat` (load) → `Quadríceps`, `Glúteos`; `Lateral
raise` (load) → `Ombros`; `Dips` (load) → `Tríceps`; `Curl` (load) → `Bíceps`; `Plank`
(duration) → `Abdômen (Core)`; `Row` (load), since deleted. Finished sessions, done sets only
unless noted, every load set at 8 reps:
- S0, `2026-09-25T09:59:59.999Z` (1 ms before the window): `Bench press` 30 kg.
- S1, `2026-09-25T10:00:00.000Z` (window start): `Bench press` 40, 40 and 42.5 kg not done;
  `Squat` 60; `Lateral raise` 8.
- S2, `2026-10-20T18:00:00.000Z`: `Push-up` 10; `Dips` 0; `Row` 50; `Plank` 60 s.
- S3, `2026-11-15T18:00:00.000Z`: `Bench press` 50; `Lateral raise` 9.
- S4, `2026-12-17T18:00:00.000Z`: `Bench press` 44 and 46; `Push-up` 9; `Squat` 57; `Dips` 5;
  `Row` 60; `Curl` 12; `Plank` 90 s.
- G, in progress, `2026-12-18T09:00:00.000Z`: `Bench press` 100 (never counted).

| Exercise | First (session) | Latest (session) | Change |
|---|---|---|---|
| `Bench press` | 40 (S1; 42.5 not done, S0 outside) | 46 (S4; S3's 50 ignored) | +15% |
| `Push-up` | 10 (S2) | 9 (S4) | -10% |
| `Squat` | 60 (S1) | 57 (S4) | -5% |
| `Lateral raise` | 8 (S1) | 9 (S3) | +12.5% |
| `Dips` | 0 (S2) | 5 (S4) | left out (first 0 kg) |
| `Curl`, `Plank`, `Row` | — | — | once / duration / no group |

Expected rows, in order: `Tríceps` `+15%` (1 exercise: `Dips` left out); `Ombros` `+13%`
(12.5 rounded away from zero); `Peito` `+3%` ((15 − 10) ÷ 2 = 2.5; 2 exercises); `Glúteos`
`-5%` and `Quadríceps` `-5%` (1 exercise each; tie A-Z). No row for the other six groups.
Slice 1's section, from S4 alone: `1 in the last 4 weeks · 0.3 per week`; rows `Abdômen
(Core)`, `Bíceps`, `Glúteos`, `Peito`, `Quadríceps`, `Tríceps`, each `1 in the last 4 weeks ·
0.3 per week`; not counted 1 (`Row`). So `Ombros` has a percent but no count row, and `Bíceps`
and `Abdômen (Core)` a count row but no percent.

1. **Rules.** `computeLoadIncrease` given S0-S4 returns exactly the rows above (group, rounded
   percent, exercise count) in that order, with `groupsExist` true. With S4's `startedAt` 1 ms
   after `now`, S4 is excluded and the rows are `Peito` `+25%` and `Tríceps` `+25%` (40 → 50;
   tie A-Z), `Ombros` `+13%`, and nothing else. After `Squat`'s `muscleGroupIds` becomes
   [`Costas`'s `id`], `Costas` `-5%` replaces `Glúteos` and `Quadríceps` (history moves). With
   no groups, no rows and `groupsExist` false. `computeTrainingFrequency`'s existing tests pass
   unmodified.
2. **Rounding and edges.** For one exercise in one group: 40 → 45 kg gives `+13%`; 40 → 35
   gives `-13%`; 250 → 249 gives `0%` (never `-0%`); 40 → 0 gives `-100%`; 0 → 5 gives no
   row. Two exercises in one group at +10% and -10% give `0%`. Two sessions with the same
   `startedAt` are ordered by session `id`. Two groups with the same name and percent come in
   `id` order. The row line for 1 and 2 exercises is `+15% in the last 12 weeks · 1 exercise`
   and `+3% in the last 12 weeks · 2 exercises`.
3. **Hook.** With the worked example stored (G included), `useTrainingFrequency(db, now)`
   returns slice 1's fields as above plus `load` with criterion 1's rows; G changes nothing;
   the database stays at `verno` 2. Storing a finished session at `2026-12-18T09:30:00.000Z`
   with one done `Bench press` set at 48 kg, with no remount: `Tríceps` `+20%`, `Ombros`
   `+13%`, `Peito` `+5%` ((20 − 10) ÷ 2), `Glúteos` and `Quadríceps` `-5%`; renaming `Peito`
   to `Chest` shows `Chest` in its place.
4. **Screen with data.** With the worked example stored, `/progress` shows the headings
   `All workouts`, `By muscle group`, `Load increase by muscle group`, in that order, slice 1's
   figures and rows as above, then the not-counted note, then the new section: the paragraph
   of Scope item 3 and a list whose items read `Tríceps` / `+15% in the last 12 weeks · 1
   exercise`, `Ombros` / `+13% …· 1 exercise`, `Peito` / `+3% …· 2 exercises`, `Glúteos` /
   `-5% …· 1 exercise`, `Quadríceps` / `-5% …· 1 exercise` (`…` = ` in the last 12 weeks `),
   then the unreadable note when above 0. `<b>Chest</b>` as a group name shows as text.
5. **Other states.** Only S4 stored: the new section shows its paragraph and `No load increase
   to show yet. A load exercise needs at least two workouts in the last 12 weeks.` and no list
   of its own. Only S0 stored: slice 1's zeros and all-at-0 message, and the same empty
   message. Nothing stored: `No finished workouts yet.` and no `h2` (slice 1 criterion 5
   unchanged). All groups deleted, worked example stored: no `Load increase by muscle group`
   heading; slice 1's `No muscle groups yet.` and link unchanged. Loading and failed: slice 1's.
6. **Existing tests, quality and device.** Only these existing assertions change, because
   criterion 4 adds a section: in `components/ProgressScreen.test.tsx`, 43-44 (the heading
   list gains `Load increase by muscle group` third), 45 (the list is taken within the
   `By muscle group` section; 46-51 stay) and 166 (`<b>Chest</b>` now appears in both sections:
   `findAllByText` with length 2). Every other assertion in `components/ProgressScreen*.test.tsx`,
   `hooks/useTrainingFrequency.test.tsx` and `lib/domain/trainingFrequency*.test.ts` stays. New
   UI uses `styles/tokens.ts` and `styles/controls.ts`; every state in criteria 4-5 passes the
   `vitest-axe` check; heading order `h1` then `h2`; UI text English; coverage meets the
   Testing/QA Guild threshold. On the device, in airplane mode, with the developer's real data,
   `/progress` shows the new section; after finishing a workout with a heavier set of an
   exercise already done earlier in the window, its groups' percent rises on reopening.
   *(manual on the device for the last sentence)*

## Edge cases
- **Exercise peaks mid-window** (S3's 50 kg): ignored; "latest", not "best", is compared, so a
  deload in the latest workout shows as a drop.
- **Latest heaviest is 0 kg** after a non-zero first: `-100%`, shown as is.
- **First at 0 kg** (bodyweight logged as 0, `Dips`): left out even if later loaded, since a
  percent of 0 is undefined. It still counts in slice 1's frequency.
- **Same load, more reps**: `0%` (reps are ignored, Open question 1).
- **Measurement kind changed** on an exercise: only its `load` entries are used; it is compared
  when at least two window sessions hold a done load set for it.
- **Deleted, ungrouped or malformed exercise**: compared but counted toward no group; no note
  (slice 1's not-counted note covers the 4-week window only).
- **Exercise in several groups**: full weight in each (`Bench press` in `Peito` and `Tríceps`).
- **Different windows on one screen**: a group can have a percent and no count row (`Ombros`),
  or a count row and no percent (`Bíceps`); each section says its own period.
- **Device clock moves**: a session after `now` is excluded until `now` passes it; nothing
  crashes. Screen left open across a window edge: recomputed on the next table change or
  reopen (slice 1's accepted behaviour).
- **Large values**: 0.25 → 500 kg gives `+199900%`; integers, no cap, the row wraps.
- **Many sessions** (hundreds via import): one pass over the sessions already read; no new read.
- **Rollback to the previous build**: nothing stored; the section disappears with the build.

## Open questions / assumptions
**For the developer to confirm** (Herald's defaults are written into the Brief above):
1. **Formula.** Default: per exercise, heaviest done set in its first vs its latest workout of
   the window; a group's figure is the plain average of its exercises; reps ignored.
   Alternatives: (a) **sum-based**, so bigger lifts weigh more: `Peito` = (46 + 9) vs (40 + 10)
   = +10% instead of the default +3%; (b) **estimated one-rep max** using reps (Epley,
   load × (1 + reps ÷ 30)): 40 kg × 10 then 46 kg × 6 is +15% by load but +4% by estimated
   max (53.3 → 55.2 kg), so heavier-but-fewer-reps counts less.
2. **Window.** Default: the last 12 weeks, separate from the frequency's 4 weeks, because a
   group trained once a week has only four workouts in 4 weeks and one 2.5 kg step on 40 kg is
   already +6%; in the worked example a 4-week window would compare nothing (only S4 is in
   it). Alternative (c): one shared 4-week window. Note: the backlog entry and slice 1's
   "Out of scope" say this slice "reuses" slice 1's window; Herald reads that as its mechanics
   (fixed ms, `startedAt`, inclusive edges), not its length. If 12 weeks is confirmed, the
   orchestrator should reword the backlog entry to match.
3. **How the percent sits next to the count rows.** Default: its own section under its own
   `h2`, its own rows and order (percent, highest first), stating its own period. Alternative:
   a third line on each `By muscle group` row. With different windows that breaks down: in the
   worked example `Ombros` (+13%) has no count row to sit on, since slice 1 hides groups at 0,
   and `Bíceps` would need a "no figure" line. It would also change slice 1's rows, which its
   Brief forbids. Order alternative: follow the count order, or A-Z.

**Herald's assumptions** ("no Guild coverage — used judgment"):
4. **Exclusions**: done once in the window; first heaviest at 0 kg; duration exercises; no
   outlier filtering (a typo of 400 kg shows as is, and is fixed by editing the history entry
   when that exists).
5. **Rounding**: whole percent, once per group, halves away from zero, `-0` shown as `0%`;
   order by the rounded value so equal-looking rows sort A-Z.
6. **Signs and wording**: `+` for rises, ASCII `-` for drops, `0%` unsigned; heading `Load
   increase by muscle group` (the developer's term, even when negative; alternative `Load
   change by muscle group`); the explanatory paragraph and the empty message as in Scope 3.
7. **No note for left-out exercises**; the paragraph explains the rules instead.
8. **Section hidden** with no finished workouts or no muscle groups, so the screen never says
   the same thing twice.
9. **No new reader**: slice 1's reader already returns every readable finished session.
10. **Size.** Six criteria; one new `/lib/domain` file and one new component, no new route or
    screen; nothing usable alone. One Artificer pass; at the limit.
11. **Docs follow-up (Artificer).** `docs/codemap.md` is at 149 of 150 lines: the feature line
    (`components/ProgressLoadSection.tsx`, `lib/domain/loadIncrease.ts`) and the `/progress`
    entry point ("workouts of the last 4 weeks, overall and per group" gains "and load
    increase over 12 weeks") need room, so Artificer must shorten older entries in the same
    change without losing facts. `docs/architecture.md` (300 of 300) needs no change: no schema,
    index or new pattern; no ADR expected.
12. **Backlog.** Herald has not edited `docs/feature-backlog.md`; the orchestrator sets this
    entry `in-progress` (and rewords it if Open question 2 keeps 12 weeks).
