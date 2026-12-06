# Feature Brief: session-current-exercise-focus

> Status: approved at Herald Checkpoint (2026-12-05).

Written by Herald (Feature Brief Mode) during `/quest-forge session-current-exercise-focus`.
Backlog entry: `docs/feature-backlog.md`, **session-current-exercise-focus**. It is one of the UI
adjustments requested after manual testing of `/session`. It builds on `workout-session` (how
sets and exercises are marked done) and on `ui-palette-refresh` (tokens, the Workouts accent).

## Title
Current exercise focus: on the in-progress session screen, make the exercise being done (or the
next one, when none is under way) stand out, and dim the others. Only the look changes.

## Context
The developer's words, translated: "I'd like the exercise I'm doing, or the next exercise, to
stand out more on the screen, with the next and previous ones a bit dimmed."

**What exists today:**
- `SessionEditorView` renders one `SessionExerciseSection` per entry of the stored session
  (`session.exercises`, from the live query), keyed by `exerciseId`. An exercise appears at most
  once in a session (architecture 4.3).
- Every section looks the same: a `<section aria-labelledby>` on `colors.surface`, padding
  `spacing.sm`, `radius.surface`. Its `h2` is the exercise name, so the region's accessible name
  is the exercise name. Tests find sections with `getByRole("region", { name })`.
- Under the `h2`, a `<p>` holds `<d> of <n> sets done` and, when the entry is done, a `Done`
  pill (`<span>`, 1px `colors.text` border, `radius.pill`). A test finds it as
  `getByText("Done", { selector: "span" })`.
- Each entry has its own `done` flag (`workout-session` scope item 5): it turns true when every
  set is done, false when a set of a done entry is unchecked or a set is added, and the
  `Mark exercise done` / `Mark exercise not done` button sets or clears it without touching the
  sets. Removing the only undone set makes the entry done.
- Session drafts live in an editor outside React state (ADR 0005). `done` flags are never
  drafts: they change only through actions, which are written at once (ADR 0010).
- `styles/tokens.ts`: `textMuted` is secondary text (about 6.9:1 on `background`, 6.0:1 on
  `surface`). `borderStrong` is about 3.6:1 on `background` and only 3.2:1 on `surface`.
  `unavailableButtonStyle` (for `aria-disabled` buttons) uses `colors.border` and `textMuted`.
  `accentWorkouts` is the Workouts accent; session screens count as Workouts
  (`ui-palette-refresh`, assumption 7).

**Modules this likely touches** (`docs/codemap.md`): a new pure function in `lib/domain/`,
`components/SessionEditorView.tsx`, `components/SessionExerciseSection.tsx`, possibly
`styles/controls.ts` (two section styles), `docs/accessibility.md` and `docs/codemap.md`.

## Scope
1. **Which exercise is current.** A pure function in `lib/domain/` (suggested name
   `findCurrentExerciseIndex(exercises)`) returns the index of the first entry, in session
   order, whose own `done` flag is `false`, or `-1` when there is none. Only the entry's `done`
   flag counts, not its sets' flags. It reads the stored record, never drafts, and keeps no
   state. So:
   - **None started**: the first exercise is current.
   - **Mid-session**: the first exercise not marked done is current, even if a later exercise
     has done sets.
   - **All done**: no exercise is current.
   - **Editing a past exercise**: changing a value (load, reps, duration, rest) of a done
     exercise changes nothing, because values never change `done`. Unchecking one of its sets,
     adding a set to it, or tapping `Mark exercise not done` makes it not done, so it becomes
     current again if it comes first.
   - **Finished early**: `Mark exercise done` on the current exercise moves the focus to the
     next exercise that is not done.
   `session-scroll-to-next-exercise` reuses this function to find "the next exercise" (see
   "Shared surfaces").
2. **Current section.** `SessionEditorView` computes the index once per render and tells each
   `SessionExerciseSection` whether it is current. The current section:
   - has `aria-current="step"` on its `<section>`;
   - shows a visible `Current` marker, a `<span>` in the progress `<p>` after
     `<d> of <n> sets done`, styled like the `Done` pill but with a 1px `colors.accentWorkouts`
     border and `colors.text` text. It is never shown with the `Done` pill, because the current
     entry is never done;
   - keeps `colors.surface` as its background and `colors.text` as its text colour;
   - has a 1px `colors.accentWorkouts` border, with a left edge `sizing.accentBar` px wide.
3. **Other sections (dimmed).** Every section that is not current, before or after it:
   - has no `aria-current` attribute and no `Current` marker;
   - has a transparent background (the page `background` shows through) and a border of the same
     widths as the current section in `colors.border` (decorative);
   - uses `colors.textMuted` as its text colour. It applies to inherited text only: the `h2`,
     the progress line, `Set <n>`, field labels and the `Done` checkbox label and pill text.
4. **What stays the same in dimmed sections.** Controls keep their own styles: inputs keep
   `inputStyle` (`colors.text` value, `borderStrong` outline), available buttons keep
   `secondaryButtonStyle`, unavailable buttons keep `unavailableButtonStyle`, alerts keep
   `alertBoxStyle`. So a dimmed button never looks like an unavailable one. No `opacity`,
   `filter`, `disabled`, `aria-disabled`, `inert`, `hidden` or `aria-hidden` is added anywhere.
   Every field and button in a dimmed section works exactly as before.
5. **No layout shift, no motion.** Both section states have the same padding and border widths,
   so nothing moves when the current exercise changes. There is no transition or animation.
   Focus never moves and the page never scrolls because of this feature. Sections are not
   remounted (keys stay `exerciseId`), so focus and drafts are kept.
6. **When it updates.** The highlight follows the stored record: after an action is written and
   the live query delivers it. If an action's save fails, `done` does not change, and neither
   does the highlight. Two windows on `/session` show the same current exercise.
7. **Documentation.** `docs/accessibility.md` gets a manual spot-check row, `PENDING`, for the
   current-exercise marker. `docs/codemap.md` lists the new `lib/domain/` file.

## Out of scope
- `session-edit-on-demand`: hiding fields behind an edit icon.
- `session-scroll-to-next-exercise`: scrolling when an exercise is finished. This feature never
  scrolls and never moves focus.
- Any data, schema or behaviour change: no new record field, no write, no change to how sets or
  exercises are marked done, no change to drafts or saving.
- Any change to accessible names, headings, labels or button texts.
- Reordering exercises, collapsing or hiding sections, or showing fewer details for dimmed ones.
- New colour tokens. Every value comes from `styles/tokens.ts` (through `styles/controls.ts`
  where a shared style fits).
- The other session states (no session, summary, expiry notice, unreadable record).

## Acceptance criteria
1. **The rule.** The pure function returns: `0` for a session where no entry is done; the index
   of the first entry with `done: false` for a mixed session (for example `[done, not done,
   done, not done]` gives `1`); `-1` when every entry is done; `-1` for an empty array. An entry
   with every set done but `done: false` counts as not done; an entry with `done: true` and
   undone sets counts as done. It does not change its input. *(test)*
2. **One current section.** On `/session` with three exercises, none done: the first region has
   `aria-current="step"` and contains a `Current` `<span>`; the other two have no
   `aria-current` attribute and no `Current` text. With every entry done, no region has
   `aria-current` and no `Current` text is shown. *(test)*
3. **It moves forward.** Checking every `Done` box of the first exercise makes the second
   region current and the first not current. The last checkbox clicked keeps focus, and
   neither `scrollIntoView` nor `window.scrollTo` is called. *(test)*
   *Note (2026-12-05):* the no-scroll and keep-focus part of this criterion is superseded by
   `session-scroll-to-next-exercise` (its criterion 17): completing the current exercise by
   checking its last set now scrolls to the next exercise and moves focus to its heading. The
   highlight part stands.
4. **Finished early.** `Mark exercise done` on the current exercise, with sets still undone,
   makes the next not-done exercise current. *(test)*
5. **Editing a past exercise.** With the first exercise done and the second current: typing a
   new load in a set of the first and leaving the field stores it and keeps the second current.
   Unchecking a set of the first then makes the first current again. Separately,
   `Mark exercise not done` on the first, or `Add set` on it, makes the first current. *(test)*
6. **Current style.** The current `<section>`'s inline style has `backgroundColor`
   `colors.surface`, text `color` `colors.text`, border colour `colors.accentWorkouts` and a left
   border width of `sizing.accentBar` px. The `Current` span has a 1px `accentWorkouts` border.
   *(test)*
7. **Dimmed style.** A non-current `<section>` has a transparent background, text `color`
   `colors.textMuted` and border colour `colors.border`. Its padding and border widths equal the
   current section's. *(test)*
8. **Dimmed controls unchanged.** In a non-current section, inputs and available buttons have
   the same inline styles as in the current section (`colors.text` text, `borderStrong`
   outline), and an unavailable button keeps `unavailableButtonStyle`. No element on the session
   screen has an `opacity` below 1, a `filter`, `disabled`, `inert`, `hidden` or `aria-hidden`
   added by this feature. *(test)*
9. **Dimmed sections stay usable.** In a non-current section: typing a value and leaving the
   field stores it, checking a `Done` box stores it, and `Add set` adds a set, all with the same
   result as before this feature. *(test)*
10. **Names unchanged.** Every region's accessible name is still its exercise name, every `h2`'s
    text is still the exercise name, and every existing session test passes without a changed
    assertion. Only render helpers may change, to pass the new current/not-current input.
    *(test)*
11. **Contrast.** Every text-on-background pair this feature uses is already checked by
    `styles/tokens.test.ts` at 4.5:1 or more (`text` on `surface`, `textMuted` on `background`),
    and `accentWorkouts` on `background` and `surface` at 3:1 or more as a non-text indicator.
    If any pair is missing there, a case is added. *(test)*
12. **Axe.** `SessionEditorView` has no axe violations with none started, mid-session and all
    done. *(test)*
13. **No data change.** Rendering, and a change of current exercise, write nothing to the
    database; the record schema in `lib/domain/workoutSession.ts` is unchanged. *(test, review)*
14. **Tokens only.** Every colour, width and spacing comes from `styles/tokens.ts`; no new token
    is added. *(review)*
15. **Docs.** `docs/accessibility.md` has a `PENDING` manual spot-check row for the current
    exercise marker (`session-current-exercise-focus`); `docs/codemap.md` lists the new file.
    *(review)*

## Edge cases
- **One exercise.** It is current until it is done, then nothing is current.
- **All done.** Every section is dimmed and no `Current` marker shows. `Finish workout` is the
  next step; it is not restyled.
- **All sets done, then `Mark exercise not done`.** The entry is not done, so it can be current
  even though its sets are all done (`workout-session` edge case).
- **`Remove last set` removes the only undone set.** The entry becomes done and the highlight
  moves on.
- **Typing in the current exercise.** Drafts never change `done`, so typing never moves the
  highlight. Only actions do.
- **Failed save.** The action does not apply, `done` stays, and so does the highlight.
- **Focus inside a section whose state changes.** The section re-renders in place; focus and
  drafts stay, and nothing scrolls.
- **Validation and save-failed messages in a dimmed section** keep `alertBoxStyle`, so they stay
  as readable as anywhere else.
- **Very long session** (30 exercises): the rule is one pass over the entries.
- **Forced colours (Windows high contrast).** Colours are replaced by system colours; the
  `Current` text still identifies the current exercise.

## Open questions / assumptions
1. **Assumption (Herald): the rule is "first exercise not marked done".** Chosen because it
   comes from the stored record alone: it survives a reload, is the same in two windows, needs
   no new state in the session editor (ADR 0005) and no new field (ADR 0010), and gives
   `session-scroll-to-next-exercise` a fixed meaning for "next". The alternative set aside was
   "the exercise last interacted with": it would need new state, be lost on reload, and differ
   between windows. Consequence for the developer to confirm: checking a set of a later
   exercise while an earlier one is not done does not move the highlight to the later one.
2. **Assumption (Herald): the entry's `done` flag decides, not its sets.** So `Mark exercise
   done` skips an exercise left unfinished on purpose, matching what the screen already shows
   with the `Done` pill.
3. **Assumption (Herald): with every exercise done, nothing is highlighted and all sections are
   dimmed.** The alternative was to show all of them undimmed, as today. Dimmed is still fully
   readable and usable.
4. **Assumption (Herald): the marker says `Current`**, for both "doing now" and "up next". The
   alternatives were `Up next` while no set is done, or `Now`. `aria-current="step"` is added
   because the sections are steps of one workout; screen-reader support for `aria-current` on a
   `<section>` varies, which is why the visible `Current` text is the main signal (also read in
   order after the heading). It sits outside the `h2`, so no accessible name changes.
5. **Assumption (Herald): dimming by colour, not opacity.** `borderStrong` is only 3.2:1 on
   `surface`, so any opacity would push input and button outlines under the 3:1 non-text floor,
   and it would fade input values too. Instead, only inherited text turns `textMuted` (6.9:1 on
   `background`, above AA's 4.5:1), and controls keep full contrast. A side effect is that a
   dimmed button never looks like an unavailable (`aria-disabled`) one.
6. **Assumption (Herald): the dimmed section's border uses `colors.border`**, which is below
   3:1. It is decorative: each section is identified by its heading, not its outline, which is
   the use `tokens.ts` allows for that colour.
7. **Assumption (Herald): the current `h2` keeps `colors.text`**, not the accent; the accent
   stays on the page title and on the current section's edge and marker.
8. **Shared surfaces.** This feature owns the "current exercise" function and the two section
   styles. `session-scroll-to-next-exercise` must reuse the function (its "next exercise" is the
   one this function returns after the exercise is marked done) and not define its own rule.
   `session-edit-on-demand`'s plain values sit inside sections, so in a dimmed section they
   inherit `textMuted` and must stay at or above 4.5:1. If `rest-timer` adds anything inside a
   section, it follows the same section colours. No data is shared or owned: nothing is stored.
