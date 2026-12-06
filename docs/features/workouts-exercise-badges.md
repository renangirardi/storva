# Feature Brief: workouts-exercise-badges

> Status: approved at Herald Checkpoint (2026-12-06), with the developer's decisions.

Written by Herald (Feature Brief Mode) during `/quest-forge workouts-exercise-badges`.
Backlog entry: `docs/feature-backlog.md`, **workouts-exercise-badges**. It is one of the UI
adjustments requested after manual testing. It changes the `/workouts` summary line that
`workout-management` defined (scope item 3, criteria 3, 4 and 20) and that
`ui-icons-actions-lists` (Out of scope, Open question 9) and `home-workout-exercise-count`
(Out of scope) left for this feature.

## Title
Exercise badges on `/workouts`: each workout row shows its exercise count, then one badge per
exercise in workout order, instead of one comma-joined summary line.

## Context
The developer's words, translated: "On the Workouts screen, the list of exercises in each
workout could be presented in a more organized and easy-to-read way, using tags or badges."
It serves the Quest Brief's "Look" amendment (inviting and friendly, one accent per area).

**What exists today:**
- `components/WorkoutList.tsx` renders a `ul` of `li`, each holding one block `Link` to
  `/workouts/edit?id=<id>` on `surface`. Inside the link: a name `span` (`wrapTextStyle`,
  `iconNameLineStyle`, `ClipboardList` icon in `accentWorkouts`), then a summary `span`
  (`hintTextStyle`, `wrapTextStyle`, `display: block`) with
  `formatWorkoutSummary(workout.items, exercisesById)`, for example
  `3 exercises · Bench press, Squat, Running`.
- The link has **no `aria-label`**: its accessible name comes from its content, so it is
  `Legs 1 exercise · Squat` today. `ui-icons-actions-lists` criterion 4 pinned it ("Each row
  link's `textContent`, accessible name and `href` are unchanged"); the `aria-label` that
  Brief mentions is on `/history` rows, not `/workouts`.
- `formatWorkoutSummary` (`lib/domain/formatWorkoutSummary.ts`) has one caller left,
  `WorkoutList`. Home uses `formatExerciseCount` since `home-workout-exercise-count`.
  `WorkoutForm.tsx` and `lib/db/startWorkoutSession.ts` use `indexExercisesById`, not it.
- A deleted exercise shows today as the text `Missing exercise` (`MISSING_EXERCISE_LABEL`,
  through `exerciseLabel`) in its place in the summary, same colour as the rest of the line
  (`workout-management` scope item 8, criterion 20).
- A workout holds 1 to 30 items, no `exerciseId` twice (`workout-management` scope item 1).
  Exercise names are 1 to 60 characters (`exercise-management`).
- `SessionExerciseProgress.tsx` has a local `pillStyle(borderColor)`: `paddingInline`
  `spacing.sm`, `1px solid` border, `radius.pill`, `fontWeight: 600`, inherited font size.
- `styles/tokens.test.ts` already checks, on `surface`: `text` and `textMuted` and
  `accentExercises` at least 4.5:1, `borderStrong` at least 3:1.
- `WorkoutList`'s component function is already over `max-lines-per-function`
  (`eslint-suppressions.json`, count 1).

**Modules this likely touches** (`docs/codemap.md`): `components/WorkoutList.tsx` and its
test, one new component for the badges (for example `components/WorkoutExerciseBadges.tsx`)
with its test, `styles/controls.ts`, the doc comment of `lib/domain/formatWorkoutSummary.ts`,
`docs/codemap.md` and `docs/accessibility.md`.

## Scope
1. **Row layout.** Each `/workouts` row link holds, in this order, as direct children:
   - the name line, unchanged (icon, name, wrapping);
   - a count line: `formatExerciseCount(workout.items.length)` (`1 exercise`, `5 exercises`)
     in `hintTextStyle`, `display: block`. No `·`, no names;
   - a badge group: a `span` with `display: flex`, `flexWrap: wrap`, gap `spacing.xs`,
     `marginTop` `spacing.xs`, holding one badge `span` per workout item, in workout order.
   Every badge is shown; there is no cap and no `+N more`. Planned sets are not shown.
2. **Badge text.** A badge's text is the exercise's current name, or `Missing exercise`
   (`MISSING_EXERCISE_LABEL`, via `exerciseLabel`) when the item's `exerciseId` is not in the
   library. Names follow renames live, as the summary does today.
3. **Badge look.** A new exported constant `badgeStyle` (a style object, no parameter) in
   `styles/controls.ts`, built only from tokens: `display: inline-block`, `maxWidth: 100%`,
   `paddingInline` `spacing.sm`, `1px solid` border in `colors.borderStrong`, `radius.pill`,
   `transparent` background, `colors.text`, font size and line height from
   `typography.scale.sm`, normal weight, `overflowWrap: anywhere`. `borderStrong` is the
   component-boundary token: 3.2:1 on `surface` (where the badges sit) and 3.6:1 on
   `background`, both above the 3:1 non-text floor.
4. **Missing exercise badge.** Normal badges share its border colour, so it is told apart
   by its **text** (`Missing exercise`) and its **dashed** border style, never by colour:
   `badgeStyle` with `borderStyle: dashed` and text colour `colors.textMuted` (6.0:1 on
   `surface`). Exported as a second constant (for example `missingBadgeStyle`) in
   `styles/controls.ts`.
5. **Not interactive.** Badges are plain `span`s: no `button`, `a`, `tabindex`, `role`,
   click handler or icon. Tapping anywhere on the row still opens the edit screen, and the
   row link stays the row's only focusable element.
6. **Assistive tech: accessible name unchanged.** The link gets an `aria-label` made of the
   workout name, one space, then `formatWorkoutSummary(workout.items, exercisesById)`, so
   its accessible name stays byte-for-byte what it is today (`Legs 1 exercise · Squat`). It
   contains every visible word in the same order (WCAG 2.5.3, Label in Name). The badges are
   **not** a `ul`/`li`: a list inside a link is announced inconsistently and its items would
   be flattened into the link's name anyway.
7. **`formatWorkoutSummary` kept, with a new job.** It stays as the source of the row link's
   accessible name and is no longer shown on screen. Its wording, signature and unit test
   (`lib/domain/formatWorkoutSummary.test.ts`) do not change; only its doc comment is updated
   to say it is the `/workouts` row link's accessible name. No dead code is left.
8. **Component split.** The badge group is its own component so `WorkoutList`'s function does
   not grow. `docs/codemap.md` gets a `workouts-exercise-badges` line naming the new files.
   `styles/tokens.ts` is not changed: its `colors` comment already sends component
   boundaries to `borderStrong`.

## Out of scope
- Home's `Start a workout` rows: `home-workout-exercise-count` owns them (done).
- The session `Current` and `Done` pills: they keep their local `pillStyle` and look.
  Moving them to `badgeStyle` would change their weight and size, which
  `session-current-exercise-focus` set, so it is not a trivial move (Open question 6).
- Malformed or unreadable workout records (no `items`, duplicate item ids): owned by
  `unreadable-workout-records`. This feature adds no guard and handles them no worse than
  today.
- `session-edit-on-demand`, the edit screen, the exercise picker and `/exercises` rows.
- Any data, schema, route or sort change. Loading, empty and failure states keep their text.

## Acceptance criteria
1. **Row content and order.** With `push day` (`Bench press`, `Squat`, `Running`), `Legs`
   (`Squat`) and `Full body` (`Running`, `Bench press`, planned sets 7 and 9) seeded, rows
   are `Full body`, `Legs`, `push day`. Each row's second `span` reads exactly `2 exercises`,
   `1 exercise`, `3 exercises`, and its badges read, in order, `Running`, `Bench press` /
   `Squat` / `Bench press`, `Squat`, `Running`. No row contains `·` in its visible text, and
   no `7` or `9`. A 30-item workout shows `30 exercises` and exactly 30 badges, with no
   `more` text. Renaming `Squat` to `Back squat` updates its badge with no reload. *(test)*
2. **Badge look.** Each exercise badge's inline style matches `badgeStyle`: `1px solid`
   border in `colors.borderStrong`, radius `radius.pill`, text `colors.text`,
   `overflowWrap: anywhere`, `maxWidth: 100%`. The badge group has `flexWrap: wrap`.
   `badgeStyle` reads only tokens and takes no parameter. The contrast pairs it relies on
   are already in `styles/tokens.test.ts` and still pass: `text` and `textMuted` at least
   4.5:1 on `surface` and `background`, `borderStrong` at least 3:1 on `surface` (3.2:1)
   and `background` (3.6:1). `styles/tokens.ts` is unchanged. *(test, existing tokens test)*
3. **Missing exercise.** A workout `[Bench press, <unknown id>]` shows badges `Bench press`
   and `Missing exercise`; the second has a `dashed` border in `colors.borderStrong` and text
   in `colors.textMuted`, the first a `solid` border in `colors.borderStrong` and text in
   `colors.text`. The dashed style and the text are the cue, not the border colour. The
   page does not crash. *(test)*
4. **Not interactive, accessible name unchanged.** A row with `Legs` (`Squat`) has a link
   with accessible name exactly `Legs 1 exercise · Squat` and `href`
   `/workouts/edit?id=<id>`. Inside the link there is no `button`, no other `a`, no
   `[tabindex]`, no `list` or `listitem` role, and the badge group contains no `svg`. The
   existing axe check (`workout-management` criterion 23) passes. `docs/accessibility.md`
   gets a `PENDING` manual-check row for the badges with a screen reader and at 320 px
   wide. *(test, doc)*
5. **No dead code, no growth.** `formatWorkoutSummary` is imported only by `WorkoutList`
   (for `aria-label`) and its test, which passes unchanged. `eslint-suppressions.json` keeps
   `components/WorkoutList.tsx` at `max-lines-per-function` count 1 or lower, and gains no
   entry for the new files. `SessionExerciseProgress.tsx` is unchanged. `npm run lint`,
   `npm run typecheck` and the test suite pass. *(review, CI)*
6. **Authorised test changes.** This feature changes, for `/workouts` only, the summary
   line set by `workout-management` scope item 3 and criteria 3, 4 and 20, and the row
   `textContent` pinned by `ui-icons-actions-lists` criterion 4. The row's accessible name
   is not changed. So in `components/WorkoutList.test.tsx`:
   - "sorts A-Z and summarises each workout in order (criterion 3)": the expected second
     values `"2 exercises · Running, Bench press"`, `"1 exercise · Squat"` and
     `"3 exercises · Bench press, Squat, Running"` become `"2 exercises"`, `"1 exercise"`
     and `"3 exercises"`; badge assertions may be added, and the `rows()` helper may also
     return badge texts.
   - "follows an exercise rename with no reload (criterion 4)": the two `findByText` calls
     for `"2 exercises · Squat, Bench press"` and `"2 exercises · Back squat, Bench press"`
     become checks of the badges `Squat` then `Back squat`, `Bench press`.
   - "shows Missing exercise for a deleted exercise (criterion 20)": the `findByText` for
     `"2 exercises · Bench press, Missing exercise"` becomes a check of the badges
     `Bench press`, `Missing exercise`.
   - "keeps each row's name, summary, href and accessible name": `link.textContent`'s
     expected `"Legs1 exercise · Squat"` becomes `"Legs1 exerciseSquat"`, and the `rows()`
     expectation `[["Legs", "1 exercise · Squat"]]` becomes `[["Legs", "1 exercise"]]`. The
     accessible-name assertion `"Legs 1 exercise · Squat"` and the `href` stay unchanged.
     Titles may say "count" or "badges" instead of "summary".
   No other existing assertion changes; in particular "keeps the icon off the summary line,
   which workouts-exercise-badges owns" passes unchanged (the second `span` is now the count
   line, still `display: block` with no icon), and `lib/domain/formatWorkoutSummary.test.ts`
   is untouched. *(existing tests)*

## Edge cases
- **30 badges on a 320 px screen:** they wrap onto several lines inside the row; no
  horizontal scroll. The row grows; that is accepted (Open question 2).
- **Long exercise name** (60 characters, or one unbroken 60-character word): the badge is at
  most the row's width and its text wraps inside it (`overflowWrap: anywhere`); the border
  stays around all its lines.
- **Long workout name:** wraps on the name line as today; badges are unaffected.
- **Several missing exercises:** each gets its own `Missing exercise` badge, in its place.
- **0 items** (not creatable; possible only in a bad stored record): count line
  `0 exercises`, an empty badge group, accessible name `<name> 0 exercises`.
- **Same exercise twice** (forbidden by the schema): each item gets its own badge. React
  keys use the item's `id`, not `exerciseId`.
- **Name with markup** (`<b>Legs</b>`): shown as plain text in the name line and the
  `aria-label`, as today.
- **Exercise list loading or failed:** the list's existing loading and failure states apply
  unchanged; no badge renders without the exercise list.
- **Shared surfaces:** nothing is stored, so there is no ownership, value range or deletion
  policy. This feature owns `badgeStyle` and the missing-badge style; later features may
  reuse them but not change their look without saying so in a criterion.

## Open questions / assumptions
1. **Resolved by the developer on 2026-12-06 ("neutral outline"): outlined badges in
   `borderStrong`.** Solid 1px neutral outline, normal text colour, no fill. Herald had
   proposed the Exercises accent (`accentExercises`); the developer chose the neutral outline.
   Also set aside: the Workouts accent; a filled badge.
2. **Confirmed by the developer: show every badge.** Typical workouts have 4 to 8 exercises, and the
   developer asked to see the list better, not shorter. Set aside: show the first 8 and a
   `+N more` badge (shorter rows, but hides names and needs its own accessible text).
3. **Confirmed by the developer: the count stays, as its own line above the badges**, reusing
   `formatExerciseCount` so `/workouts` and Home say it the same way. Set aside: drop the
   count (badges are countable but 30 are not), or put it inline as the first badge.
4. **Confirmed by the developer: keep the accessible name via `aria-label` and
   `formatWorkoutSummary`**, as asked. Set aside: a `ul`/`li` of badges with the name taken
   from content, which would change the pinned name to something like
   `Legs 1 exercise Squat` and need another authorised test change.
5. **Confirmed by the developer: missing exercise = text + dashed border + muted text.**
   Today it is text only. With the neutral outline its border colour matches normal badges,
   so the dashed style and the text are the cue.
6. **Confirmed by the developer: session pills not moved.** Reusing `badgeStyle` for `Current` and
   `Done` would shrink their text and drop their bold weight. If you want one style for all
   pills, that is a small follow-up feature, not part of this one.
7. **Correction to the request:** the `/workouts` row link had no `aria-label`; its name came
   from its content and was pinned by `ui-icons-actions-lists` criterion 4. This feature
   adds the `aria-label` to keep that name unchanged.
