# Feature Brief: progress-load-increase

> Status: approved (Herald Checkpoint, 2026-12-18; Q1 (b), Q2 12 weeks, Q3 own section).
> (Open questions 1-3); the details of answer 1 are Herald's defaults, listed as assumptions.

Written by Herald (Feature Brief Mode) during `/quest-forge progress-load-increase`. Backlog
entry: `docs/feature-backlog.md`, **progress-load-increase** ("Add each muscle group's average
load increase, in %, to `/progress`, reusing `progress-dashboard`'s window and group-matching
rules. Slice 2 of the 2026-12-18 split."). Slice 1, `progress-dashboard`, is done; its approved
Brief reserved this section for this slice and fixed what it must not change.

## Title
Load increase on `/progress`: a third section showing, per muscle group, the average change in
estimated one-rep max (load and reps) between each exercise's first and latest workout of the
last 12 weeks.

## Context
The Quest Brief's "Review" goal shows what was done; `progress-dashboard` added how often each
muscle group is trained. This slice adds whether the weights are going up, the second half of
the developer's original `progress-dashboard` request, as text and numbers only.

**What exists today:**
- `workout_sessions` (`lib/domain/workoutSession.ts`): a finished session has `startedAt` and
  `exercises[]`, each with `exerciseId`, a `measurementKind` snapshot (`load` or `duration`) and
  `sets[]`. A load set is `{ id, kind: "load", loadKg, reps, done }`, `loadKg` 0 to 500 in
  0.25 steps, `reps` a whole number 1 to 100 (`lib/domain/exercise.ts`). An exercise appears at
  most once per session (architecture 4.3).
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
- No estimated-max formula exists anywhere in the code or the Guilds.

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
   - **Estimated one-rep max (e1RM) of a set**, Epley: `loadKg × (1 + reps ÷ 30)` when
     `reps` ≥ 2; `loadKg` itself when `reps` is 1. No rep cap (1 to 100 all count as given).
     A set at 0 kg has e1RM 0.
   - **Per exercise** (`exerciseId`): its window sessions with at least one done load set,
     ordered by `startedAt`, then session `id`. The **first** and **latest** of them each give
     the highest e1RM among their done load sets (not the heaviest load). Change = (latest −
     first) ÷ first, kept unrounded. An exercise is **left out** when it has fewer than two
     such sessions, or when its first e1RM is 0 (first best set at 0 kg). Sessions in between
     are ignored.
   - **Per muscle group**: an exercise counts toward every group its **current**
     `muscleGroupIds` holds (`exerciseMuscleGroups` semantics: absent, malformed, dangling or
     deleted-exercise means no group), with full weight in each. A group's figure is the plain
     average of its exercises' changes, × 100, **rounded once** to a whole percent, halves
     away from zero (`3.5` → `4`, `-12.5` → `-13`); a result of `-0` is `0`.
   - **Exact arithmetic**: nothing is rounded before that single step. One way: an e1RM × 120
     is the integer `4 × loadKg × (30 + reps)` (`4 × loadKg × 30` when `reps` is 1), so the
     best set per session is picked by comparing integers and each change is an exact
     fraction; the group average is summed as fractions (e.g. `BigInt` numerator and
     denominator) so an exact half is never lost to binary rounding.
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
   - a muted paragraph: `Last 12 weeks: each load exercise's best done set in its first and
     latest workout, with reps taken into account (estimated one-rep max), averaged per muscle
     group. Exercises done once, or first done at 0 kg, are left out.`;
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
- **`unreadable-session-records`** and **`unreadable-exercise-records`** own damaged records,
  including a set with 0 or missing reps (the schema refuses it, so its session is unreadable);
  this section uses the same readable sessions and the same `exerciseMuscleGroups` semantics,
  and adds no note of its own.
- **`data-export-import`** owns imported data; nothing here is stored.

Minimum-scope calls for this iteration (Herald's own):
- Charts or any graphic (Quest Brief: text and numbers only).
- Per-exercise figures, tapping a group to see its exercises, or a list of left-out exercises.
- Showing the estimated one-rep max itself; volume; any duration-based progress.
- A choice of formula, a rep cap, or a user-chosen window, calendar weeks or week-by-week
  history.
- Outlier filtering, deload detection or weighting exercises by size.
- Any stored statistic, Dexie schema change or index; a new accent, icon or route.

## Acceptance criteria
Fixture: `now` = `2026-12-18T10:00:00.000Z`, so the 12-week window starts
`2026-09-25T10:00:00.000Z` (slice 1's 4-week window starts `2026-11-20T10:00:00.000Z`);
`fake-indexeddb` with the eleven seeded groups. Criteria 1-2 are unit tests, 3 unit tests with
the database, 4-5 component tests unless marked; "device" means Chrome on the developer's
Android phone, in the installed app. Every value below is valid for `workoutSessionSchema`.
`40×10` means 40 kg for 10 reps; e1RM values shown to two decimals are exact in the rules.

**Worked example.** Exercises and their current groups: `Bench press` (load) → `Peito`,
`Tríceps`; `Push-up` (load) → `Peito`; `Squat` (load) → `Quadríceps`, `Glúteos`; `Lateral
raise` (load) → `Ombros`; `Dips` (load) → `Tríceps`; `Curl` (load) → `Bíceps`; `Plank`
(duration) → `Abdômen (Core)`; `Row` (load), since deleted. Finished sessions, done sets only
unless noted:
- S0, `2026-09-25T09:59:59.999Z` (1 ms before the window): `Bench press` 30×10.
- S1, `2026-09-25T10:00:00.000Z` (window start): `Bench press` 40×10, 42×5, and 42.5×10 not
  done; `Squat` 75×1; `Lateral raise` 8×20.
- S2, `2026-10-20T18:00:00.000Z`: `Push-up` 10×10; `Dips` 0×10; `Row` 50×10; `Plank` 60 s.
- S3, `2026-11-15T18:00:00.000Z`: `Bench press` 50×4; `Lateral raise` 8×30.
- S4, `2026-12-17T18:00:00.000Z`: `Bench press` 46×6 and 42×8; `Push-up` 10×12; `Squat` 60×6;
  `Dips` 5×10; `Row` 60×10; `Curl` 12×10; `Plank` 90 s.
- G, in progress, `2026-12-18T09:00:00.000Z`: `Bench press` 100×5 (never counted).

| Exercise | First: best set → e1RM | Latest: best set → e1RM | Change |
|---|---|---|---|
| `Bench press` | S1 40×10 → 53.33 | S4 46×6 → 55.20 | +3.5% |
| `Push-up` | S2 10×10 → 13.33 | S4 10×12 → 14 | +5% |
| `Squat` | S1 75×1 → 75 | S4 60×6 → 72 | -4% |
| `Lateral raise` | S1 8×20 → 13.33 | S3 8×30 → 16 | +20% |
| `Dips` | S2 0×10 → 0 | S4 5×10 → 6.67 | left out (first 0 kg) |
| `Curl`, `Plank`, `Row` | — | — | once / duration / no group |

Notes: S1's 42×5 (e1RM 49) is heavier but loses to 40×10; 42.5×10 is not done; S0 is outside.
S4's 42×8 (53.20) loses to 46×6; S3's `Bench press` 50×4 (56.67) is in between, so ignored.
`Squat` 75×1 counts as 75, not 77.5. `Lateral raise` 30 reps count in full (no cap).

Expected rows, in order: `Ombros` `+20%` (1 exercise); `Peito` `+4%` ((3.5 + 5) ÷ 2 = 4.25;
2 exercises); `Tríceps` `+4%` (3.5 rounded away from zero; 1 exercise: `Dips` left out; tie
with `Peito` A-Z); `Glúteos` `-4%` and `Quadríceps` `-4%` (1 exercise each; tie A-Z). No row
for the other six groups. Slice 1's section, from S4 alone: `1 in the last 4 weeks · 0.3 per
week`; rows `Abdômen (Core)`, `Bíceps`, `Glúteos`, `Peito`, `Quadríceps`, `Tríceps`, each `1
in the last 4 weeks · 0.3 per week`; not counted 1 (`Row`). So `Ombros` has a percent but no
count row, and `Bíceps` and `Abdômen (Core)` a count row but no percent.

1. **Rules.** `computeLoadIncrease` given S0-S4 returns exactly the rows above (group, rounded
   percent, exercise count) in that order, with `groupsExist` true. With S4's `startedAt` 1 ms
   after `now`, S4 is excluded and the rows are `Ombros` `+20%`, then `Peito` `+6%` and
   `Tríceps` `+6%` (53.33 → S3's 56.67 = +6.25%; 1 exercise each; tie A-Z), and nothing else.
   After `Squat`'s `muscleGroupIds` becomes [`Costas`'s `id`], `Costas` `-4%` replaces
   `Glúteos` and `Quadríceps` (history moves). With no groups, no rows and `groupsExist`
   false. `computeTrainingFrequency`'s existing tests pass unmodified.
2. **Formula, rounding and edges.** For one exercise in one group, each session holding one
   done set: 40×10 → 45×10 gives `+13%`; 40×10 → 35×10 gives `-13%`; 250×5 → 249×5 gives
   `0%` (never `-0%`); 40×10 → 0×10 gives `-100%`; 0×10 → 5×10 gives no row; 40×8 → 40×10
   gives `+5%` (same load, more reps); 40×1 → 40×2 gives `+7%` (40 → 42.67; reps 1 = load);
   20×10 → 20×100 gives `+225%` (no cap). Two exercises in one group at +10% and -10% give
   `0%`. Two sessions with the same `startedAt` are ordered by session `id`. Two groups with
   the same name and percent come in `id` order. The row line for 1 and 2 exercises is
   `+4% in the last 12 weeks · 1 exercise` and `+4% in the last 12 weeks · 2 exercises`.
3. **Hook.** With the worked example stored (G included), `useTrainingFrequency(db, now)`
   returns slice 1's fields as above plus `load` with criterion 1's rows; G changes nothing;
   the database stays at `verno` 2. Storing a finished session at `2026-12-18T09:30:00.000Z`
   with one done `Bench press` set 48×10 (e1RM 64, +20%), with no remount: `Ombros` `+20%`,
   `Tríceps` `+20%` (tie A-Z), `Peito` `+13%` ((20 + 5) ÷ 2 = 12.5), `Glúteos` and
   `Quadríceps` `-4%`; renaming `Peito` to `Chest` shows `Chest` in its place.
4. **Screen with data.** With the worked example stored, `/progress` shows the headings
   `All workouts`, `By muscle group`, `Load increase by muscle group`, in that order, slice 1's
   figures and rows as above, then the not-counted note, then the new section: the paragraph
   of Scope item 3 and a list whose items read `Ombros` / `+20% …· 1 exercise`, `Peito` /
   `+4% …· 2 exercises`, `Tríceps` / `+4% …· 1 exercise`, `Glúteos` / `-4% …· 1 exercise`,
   `Quadríceps` / `-4% …· 1 exercise` (`…` = ` in the last 12 weeks `), then the unreadable
   note when above 0. `<b>Chest</b>` as a group name shows as text.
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
   `/progress` shows the new section; after finishing a workout whose best set of an exercise
   done earlier in the window beats that exercise's latest best (more load or more reps), its
   groups' percent rises on reopening. *(manual on the device for the last sentence)*

## Edge cases
- **Exercise peaks mid-window** (S3's 50×4): ignored; "latest", not "best", is compared, so a
  deload in the latest workout shows as a drop.
- **Heavier but fewer reps**: can count less, or as a drop (S1's 42×5 loses to 40×10; 46×6
  after 40×10 is +3.5%, not the +15% of load alone).
- **Same load, more reps**: a rise (`Push-up` 10×10 → 10×12 is +5%).
- **Single reps**: a 1-rep set counts as its load (`Squat` 75×1 → 75); 2 reps already add 6.7%.
- **Very high reps**: no cap; Epley grows with reps (20×100 → 86.67), so a high-rep exercise
  can show large rises; shown as is.
- **0 or missing reps**: refused by the schema (`reps` is a whole number 1 to 100); the session
  is unreadable and never reaches this rule (`unreadable-session-records`).
- **Latest best set at 0 kg** after a non-zero first: e1RM 0, `-100%`, shown as is.
- **First best set at 0 kg** (bodyweight logged as 0, `Dips`): left out even if later loaded,
  since a percent of 0 is undefined, whatever the reps. It still counts in slice 1's frequency.
- **Measurement kind changed** on an exercise: only its `load` entries are used; it is compared
  when at least two window sessions hold a done load set for it. Duration entries never count.
- **Deleted, ungrouped or malformed exercise**: compared but counted toward no group; no note
  (slice 1's not-counted note covers the 4-week window only).
- **Exercise in several groups**: full weight in each (`Bench press` in `Peito` and `Tríceps`).
- **Different windows on one screen**: a group can have a percent and no count row (`Ombros`),
  or a count row and no percent (`Bíceps`); each section says its own period.
- **Device clock moves**: a session after `now` is excluded until `now` passes it; nothing
  crashes. Screen left open across a window edge: recomputed on the next table change or
  reopen (slice 1's accepted behaviour).
- **Large values**: 0.25×1 → 500×100 gives `+866567%`; exact, no cap, the row wraps.
- **Many sessions** (hundreds via import): one pass over the sessions already read; no new read.
- **Rollback to the previous build**: nothing stored; the section disappears with the build.

## Open questions / assumptions
**Decided by the developer at the Herald Checkpoint, 2026-12-18:** "1- b / 2- 12 weeks /
3- own section / Approved" (translated).
1. **Formula: (b), estimated one-rep max using reps.** Set aside: heaviest load only, reps
   ignored (Herald's earlier default); (a) sum-based. Herald's details are assumptions 4-8.
2. **Window: the last 12 weeks**, separate from the frequency's 4 weeks. Set aside: (c) one
   shared 4-week window. The backlog entry and slice 1's "Out of scope" say this slice
   "reuses" slice 1's window; read as its mechanics (fixed ms, `startedAt`, inclusive edges),
   not its length. The orchestrator rewords the backlog entry to say 12 weeks.
3. **Own section** under its own `h2`, its own rows and order (percent, highest first),
   stating its own period. Set aside: a third line on each `By muscle group` row; following
   the count order or A-Z.

**Herald's assumptions** ("no Guild coverage — used judgment"):
4. **Epley**, `load × (1 + reps ÷ 30)`: no Guild or code names a formula; Epley is the most
   widely used, one line of arithmetic, and the developer chose (b) from an example computed
   with it. Alternative: Brzycki (`load × 36 ÷ (37 − reps)`), which breaks down at 37 reps,
   while the schema allows 100.
5. **Reps 1 = load**: a single is the lift itself, so it is not inflated by 3.3%; this is the
   usual Epley convention. Alternative: apply the formula unchanged (75×1 → 77.5).
6. **Best set per session = highest e1RM** among done load sets, not heaviest load, so a
   heavier set with few reps does not hide a better set. Alternative: the heaviest set's e1RM.
7. **No rep cap**: every logged rep counts, so high-rep exercises (`Lateral raise` 8×20 →
   8×30, +20%) show progress; the bias at high reps mostly cancels, since each exercise is
   compared with itself. Alternative: count reps above 12 as 12 (that example would be 0%).
8. **Exclusions**: done once in the window; first best set at 0 kg; duration exercises; no
   outlier filtering (a typo of 400 kg shows as is, fixed by editing the history entry).
9. **Rounding**: exact arithmetic, whole percent, once per group, halves away from zero, `-0`
   shown as `0%`; order by the rounded value so equal-looking rows sort A-Z.
10. **Signs and wording**: `+` for rises, ASCII `-` for drops, `0%` unsigned; heading `Load
    increase by muscle group` (the developer's term, even when negative; alternative `Load
    change by muscle group`); the paragraph and the empty message as in Scope 3; the e1RM
    itself is never shown.
11. **No note for left-out exercises**; the paragraph explains the rules instead.
12. **Section hidden** with no finished workouts or no muscle groups, so the screen never says
    the same thing twice.
13. **No new reader**: slice 1's reader already returns every readable finished session.
14. **Size.** Six criteria; one new `/lib/domain` file and one new component, no new route or
    screen; nothing usable alone. One Artificer pass; at the limit.
15. **Docs follow-up (Artificer).** `docs/codemap.md` is at 149 of 150 lines: the feature line
    (`components/ProgressLoadSection.tsx`, `lib/domain/loadIncrease.ts`) and the `/progress`
    entry point ("workouts of the last 4 weeks, overall and per group" gains "and load
    increase over 12 weeks") need room, so Artificer must shorten older entries in the same
    change without losing facts. `docs/architecture.md` (300 of 300) needs no change: no schema,
    index or new pattern; no ADR expected.
16. **Backlog.** Herald has not edited `docs/feature-backlog.md`; the orchestrator sets this
    entry `in-progress` and rewords it to say the last 12 weeks instead of "reusing
    `progress-dashboard`'s window" (Open question 2, decided).
