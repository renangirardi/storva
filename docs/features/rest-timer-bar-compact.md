# Feature Brief: rest-timer-bar-compact

Make the rest timer bar shorter: drop its exercise title and trim its top and bottom padding.

## Context
Written by Herald (Feature Brief Mode) during `/quest-forge rest-timer-bar-compact`. Backlog
entry: `docs/feature-backlog.md`, **rest-timer-bar-compact**. The developer's request (from
Portuguese): the area with the rest timer and the exercise title got too tall; remove the title,
since the time does not need to say which exercise it belongs to, and remove about 25% of the
top and bottom padding of the area holding the timer and the Start button.

It changes the bar that `rest-timer-countdown` defined (Scope item 2, criterion 2) and that
`rest-timer-beep` and `rest-timer-wake-lock` extended. Since `session-rest-read-only`, each
exercise's progress line already shows its rest (`Rest 90s`, `Rest 0s`), so the bar no longer
has to name the exercise. The Quest Brief's app-level criteria do not change.

What the title is today, verified in `components/RestTimerBar.tsx` and `styles/restTimer.ts`:
- A plain `<p>` (`restTimerLabelStyle`, `typography.scale.sm`, clamped to
  `REST_TIMER_LABEL_MAX_LINES` = 2 lines) built by `labelText`: `Rest for <exercise>` (idle
  ready, and during or after a run with the run's exercise), `No rest for <exercise>` (current
  exercise has rest 0) or `All exercises done`.
- It is **not** part of any accessible name or live region. The group is named `Rest timer`, the
  digits `Rest time left`, the button `Start rest` / `Stop rest`. The `status` line holds only
  `Rest over`, and the `aria-live` notice line holds only the wake lock notice. None of these
  holds an exercise name. Removing the title therefore needs no replacement name.

Height today: `REST_TIMER_BAR_HEIGHT` = top edge 1 + padding `spacing.sm` 8 + label 2 x 20 +
`Rest over` line 20 + row `max(48, 48)` 48 + notice line 20 + padding `spacing.sm` 8 = **145 px**.

Likely modules (`docs/codemap.md`, `rest-timer-countdown`): `components/RestTimerBar.tsx`,
`styles/restTimer.ts`, and their tests. `components/RestTimerButton.tsx`,
`components/SessionScreen.tsx`, `components/SessionEditorView.tsx`, `hooks/useRestTimer.ts` and
`lib/domain/restTimer.ts` are read but not changed.

## Scope
1. **No title.** The bar renders no label line in any state. It holds, in order, the `status`
   line (`Rest over` or empty), the row with the digits and the Start / Stop button, and the
   wake lock notice line. `labelText`, `restTimerLabelStyle` and `REST_TIMER_LABEL_MAX_LINES`
   are removed. No exercise name and no `No rest` / `All exercises done` text appears in the bar.
2. **States without the title.** Idle still follows the current exercise through the digits:
   its stored rest as `m:ss`, or `0:00` with Start unavailable (`aria-disabled="true"`) for a
   rest of 0 or with every exercise done. Running, Stop, Rest over, the beep and the wake lock
   behave exactly as before. The accessible names (`Rest timer`, `Rest time left`, `Start rest`,
   `Stop rest`) and the `status` / notice regions do not change.
3. **Padding.** The bar's top and bottom padding go from `spacing.sm` (8 px) to `spacing.xs`
   (4 px): `paddingTop: spacing.xs`, `paddingBottom: calc(spacing.xs px + safe area)`. The
   developer asked for about 25% (6 px), which is not on the spacing scale (`xs` 4, `sm` 8); the
   nearest token that changes anything is `xs` (open question 1). The inline padding
   (`spacing.sm`) and the 1 px top edge do not change.
4. **Height and reserved space.** `REST_TIMER_BAR_HEIGHT` = 1 + `spacing.xs` + 20 (`Rest over`
   line) + `max(sizing.touchTarget, timer line height)` + 20 (notice line) + `spacing.xs` =
   **97 px** (48 px, a third, less). Its doc comment lists exactly these parts.
   `REST_TIMER_RESERVED_SPACE`, the content's bottom padding (`restTimerContentStyle`) and the
   document's `scroll-padding-bottom` keep deriving from that one constant, so all three follow.
5. **Touch target.** The Start / Stop button keeps `minHeight` and `minWidth` of
   `sizing.touchTarget` (48 px); the row keeps its 48 px height.
6. **Docs.** `docs/accessibility.md`: the rest timer manual-check row drops "with a long exercise
   name at 320 px" (the bar has no name any more). `docs/codemap.md` needs no change. The
   approved Briefs of `rest-timer-countdown` and `session-rest-read-only` are not rewritten; this
   Brief supersedes their label lines.

## Out of scope
- Collapsing the always-reserved `Rest over` line or wake lock notice line (open question 3).
  Both stay 20 px tall when empty, as `rest-timer-countdown` and `rest-timer-wake-lock` decided.
- Showing a reason for an unavailable Start in the bar, with or without the exercise name
  (open question 2).
- Any change to the digits, the button's look or text, colours, the beep, the wake lock,
  `useRestTimer` (its state keeps `exerciseName`), `restIdleState` or the timer's behaviour.
- New spacing tokens or changes to `styles/tokens.ts`.
- The exercise sections, the progress line's `Rest <n>s`, or anything outside the bar.

## Acceptance criteria
Tests render `SessionScreen` against a real database with Push day (Bench press, rest 90;
Running, rest 60), as `components/SessionScreen.restTimer.test.tsx` does today.

1. **No title in any state** (changes `rest-timer-countdown` Scope item 2 and criterion 2, and
   `session-rest-read-only`'s "keeps the bar at No rest for the exercise"). Inside the
   `Rest timer` group, no text contains `Bench press`, `Running`, `Rest for`, `No rest for` or
   `All exercises done`: idle, running, after Rest over, with Bench press's rest stored as 0, and
   with every exercise done. The group keeps the name `Rest timer`, the `timer` keeps
   `aria-label="Rest time left"`, the button is named `Start rest` / `Stop rest`, and the
   `status` text is `""` except `Rest over`. *(test)*
2. **Idle still follows the current exercise.** The digits read `1:30` with Start available;
   after Bench press is marked done, `1:00`. With Running's rest stored as 0 they read `0:00`
   and Start has `aria-disabled="true"` and pressing it starts nothing; with every exercise done,
   `0:00` and `aria-disabled="true"`. Every other assertion of the existing rest timer, beep and
   wake lock tests holds unchanged. *(test)*
3. **Padding.** The bar's inline style has `padding-top` `4px` (`spacing.xs`), a
   `padding-bottom` of `calc(4px + env(safe-area-inset-bottom))`, and inline padding `8px`
   (`spacing.sm`), unchanged. *(test)*
4. **Height and reserved space.** `REST_TIMER_BAR_HEIGHT` is `97` and equals 1 + `spacing.xs` +
   two `typography.scale.sm` line heights (the `Rest over` and notice lines) +
   `max(sizing.touchTarget, typography.scale.timer` line height`)` + `spacing.xs`. The
   content's bottom padding and the document's `scroll-padding-bottom` both equal
   `calc(97px + env(safe-area-inset-bottom))`, so a focused control stops above the bar (jsdom
   has no layout; the "focus not hidden under the bar" row of `docs/accessibility.md` stays a
   manual check). The Start / Stop button keeps `minHeight` and `minWidth` `48px`. *(test)*
5. **Accessibility.** `SessionScreen` has no axe violations idle, running, after Rest over and
   with every exercise done; `RestTimerBar` alone has none with a rest of 0. *(test)*
6. **Tests that change, and only these.** Each change below follows from criterion 1, 3 or 4;
   each line names a change that must happen. Any other existing test that has to change is
   raised at the Checkpoint, not changed silently. Retargeting means: a wait or check on the
   title is replaced with the digits (`1:00` for Running, `0:00`) or Start's `aria-disabled`, and
   the test's other assertions stay.
   - `styles/restTimer.test.ts`, "the bar's height" > "is the earlier height plus one small line
     for the notice": rewritten to criterion 4's sum and `97`; the import of
     `REST_TIMER_LABEL_MAX_LINES` goes.
   - `components/RestTimerBar.test.tsx`: "starts nothing and calls nothing when Start is
     unavailable" drops its `No rest for Bench press` check (line 117) for `aria-disabled`.
     "caps a very long exercise name at two lines and keeps the time and button" is replaced by
     "shows no exercise name, even a very long one, and keeps the time and button".
   - `components/SessionScreen.restTimer.test.tsx`: the `label` helper goes. Retargeted: "shows
     the current exercise's stored rest, then the next one" (lines 80, 86); "is unavailable with
     a rest of 0 and does nothing when pressed" (93, 96); "says all exercises are done, with
     Start unavailable" (111, renamed "shows 0:00 with Start unavailable when every exercise is
     done"); "counts down, keeps focus and ignores edits during the run" (131); "clears Rest over
     when the current exercise changes" (191); "keeps Rest over when the last exercise is done
     mid-run" (199; the check at 211 goes); "has no axe violations idle, running, over and
     unavailable" (302). New assertions for criteria 1 and 3 may go in a new test here.
   - `components/SessionScreen.restTimerEdges.test.tsx`: "keeps the time and the label when the
     running exercise's rest is stored as 120" (131 goes; renamed "keeps the time when ...");
     "returns to idle when Start is pressed over an unavailable Rest over (Artificer's choice)"
     (167, retargeted to `0:00`).
   - `components/SessionScreen.restBeep.test.tsx`, "creates no context when an unavailable Start
     is pressed" (lines 50, 52), and `components/SessionScreen.wakeLock.test.tsx`, "requests
     nothing at mount, idle or on an unavailable Start" (lines 51, 54): waits retargeted.
   - `components/SessionScreen.rest-read-only.test.tsx`: "shows Rest 0s and keeps the bar at No
     rest for the exercise" (line 97 goes; renamed "shows Rest 0s with Start unavailable in the
     bar"); "has none with every exercise done" (139, wait retargeted to the
     `Mark exercise not done, Running` button). *(test)*

## Edge cases
- **Very long exercise name.** Has no effect on the bar's height or content; the 320 px layout
  of the row (`30:00` and `Stop rest` on one line) is unchanged.
- **`Rest over` and the wake lock notice shown together.** Both fit in their reserved lines; the
  height stays 97 px and nothing moves.
- **Run started on Bench press, Bench press marked done mid-run.** The digits keep counting the
  run; nothing in the bar shows that the current exercise changed until the run ends or stops
  (before, the title kept the run's exercise; now there is no title).
- **Safe area.** The bottom padding still adds `env(safe-area-inset-bottom)`; the reserved space
  still includes it.
- **Idle with no `Rest over`.** The empty 20 px `status` line now sits directly under the top
  edge, so the visible space above the row is 4 + 20 px (open question 3).

## Open questions / assumptions

Resolved at the Herald Checkpoint (2026-12-17): every default below was approved, including
`spacing.xs` (4 px) for the top and bottom padding.
1. **Padding value** (proposed default: `spacing.xs`, 4 px, a 50% cut, height 97 px). The
   developer asked for about 25% (6 px), which is not a spacing token and would be a hardcoded
   or derived off-scale value against the UX/Frontend Guild's "Design tokens" rule. Set aside:
   `spacing.sm * 0.75` = 6 px (height 101 px); adding a token (`styles/tokens.ts`, out of scope).
2. **No reason shown for an unavailable Start** (proposed default: none). With rest 0 or every
   exercise done the bar shows `0:00` and a dimmed Start; the reason is visible in the list
   (`Rest 0s`, the Done markers), and a screen reader hears Start as unavailable. Set aside:
   `No rest` / `All exercises done` without the name, either in a new line (back to +20 px) or
   in the `status` line (it would be announced on every exercise change, and the existing `""`
   status assertions would change).
3. **Reserved empty lines** (proposed default: keep). The `Rest over` and notice lines are
   reserved so nothing moves when they appear; together 40 px of the 97, mostly empty. Making
   them collapse or share the row would be a separate backlog entry if the bar still feels tall.
4. **Assumption:** "the area holding the timer and the Start button" is the bar as a whole, so
   "top and bottom padding" means the bar's `paddingTop` / `paddingBottom`, not the empty
   reserved lines.
