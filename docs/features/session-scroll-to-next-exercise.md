# Feature Brief: session-scroll-to-next-exercise

> Status: approved at Herald Checkpoint (2026-12-05), with the developer's decisions.

Written by Herald (Feature Brief Mode) during `/quest-forge session-scroll-to-next-exercise`.
Backlog entry: `docs/feature-backlog.md`, **session-scroll-to-next-exercise**. It is one of the
UI adjustments requested after manual testing of `/session`. It builds on `workout-session`
(how an exercise is marked done, how actions are saved) and on `session-current-exercise-focus`
(which exercise is current).

## Title
Scroll to the next exercise: on the in-progress session screen, when the current exercise
becomes done (by pressing `Mark exercise done`, or by checking its last undone set), scroll to
the exercise that becomes current, once the change is stored, and move focus to its heading.

## Context
The developer's words, translated: "When I click 'exercise finished', the screen can scroll
automatically to the next one. Only for exercises, not for sets." At the Herald Checkpoint the
developer extended this to the automatic done: a set check that completes the current exercise
scrolls too; a set check that does not complete it does not.

**What exists today:**
- `SessionEditorView` renders one `SessionExerciseSection` per entry of the stored session
  (`session.exercises`, from the live query), then a `Finish workout` button and the discard
  button. Each section is a `<section aria-labelledby>` whose `h2` is the exercise name; the
  `h2` has no `tabIndex` today.
- The current exercise is `findCurrentExerciseIndex(session.exercises)`
  (`lib/domain/findCurrentExerciseIndex.ts`): the first entry whose own `done` flag is false,
  or `-1` when every entry is done. It reads the stored record only. The current section has
  `aria-current="step"` and a `Current` pill (`session-current-exercise-focus`).
- An entry's `done` changes in these ways (`workout-session` scope item 5):
  - the `Mark exercise done` button (`aria-label` `Mark exercise done, <name>`) sends
    `{ type: "exercise-done", done: true }` through `onEdit` (`editor.act`). When done, the
    same button reads `Mark exercise not done` and clears the flag;
  - **automatically**: a set change (`{ type: "set-done", done: true }`) that leaves every set
    done sets the entry's `done` in the same stored edit. This path exists in the code today;
  - `Remove last set` removing the only undone set also leaves the entry done.
- `editor.act` (ADR 0005, `lib/db/createSessionEditor.ts`) returns `void`. It first saves every
  pending valid draft; if that save fails, the action does not run. Otherwise it writes the
  edit; on failure the screen-level save-failed alert shows and the record is unchanged. If the
  session ended elsewhere, the change is refused. The stored result reaches the view through
  the live query as a new `session` prop, not through `act`.
- `session-current-exercise-focus` criterion 3 has a permanent test in
  `components/SessionScreen.focus.test.tsx`, named "criterion 3: checking every Done box of the
  current exercise moves the highlight, keeps focus and does not scroll". It asserts that focus
  stays on the last checkbox and that neither `scrollIntoView` nor `window.scrollTo` is called.
  This feature changes that behaviour (criterion 17).
- Headings that receive focus after an action already use `tabIndex={-1}` elsewhere
  (`StartWorkoutSection`, `WorkoutInProgressSection`, `UnreadableSessionSection`).
- There is no sticky or fixed header; the only sticky element (`UpdateBanner`) sits at the
  bottom. jsdom has neither `Element.prototype.scrollIntoView` nor `window.matchMedia`.
- No code in the app scrolls or reads `prefers-reduced-motion` today.

**Modules this likely touches** (`docs/codemap.md`): `components/SessionEditorView.tsx`,
`components/SessionExerciseSection.tsx`, possibly `components/SessionSetRow.tsx` (to identify the
triggering checkbox), possibly `lib/db/createSessionEditor.ts` (to report an action's outcome),
possibly a small helper in `lib/platform/` for the reduced-motion query, `vitest.setup.ts`,
`components/SessionScreen.focus.test.tsx` (criterion 17 only), `docs/accessibility.md` and, if a
file is added, `docs/codemap.md`.

## Scope
1. **Trigger.** Exactly two actions in this window, each only when the exercise it acts on was
   the current exercise on screen at the moment of the action:
   - a press of `Mark exercise done` on that exercise;
   - checking a set's `Done` box of that exercise when the stored result has the exercise done
     (the automatic done: the checked set was its last undone set).

   Nothing else scrolls: not checking a set that leaves the exercise not done, not unchecking a
   set, not `Mark exercise not done`, `Add set`, `Remove last set` (even when it leaves the
   entry done), typed values, `Finish workout`, nor a change that arrives from another window.
   The control pressed or checked is "the triggering control" below.
2. **When.** After the action is stored and the screen shows the result, never on the press
   itself. "Shows the result" means the stored session the view renders has the exercise done,
   so the `Current` marker has already moved when the scroll runs. If the preceding draft save
   fails, the action's write fails, or the change is refused, nothing scrolls and focus stays
   on the triggering control.
3. **Where.** The target is computed with `findCurrentExerciseIndex` on the stored session the
   view renders after the save. No other rule decides the next exercise.
   - Index `>= 0`: the target is that exercise's `<section>`, scrolled with
     `scrollIntoView({ block: "start", behavior })`.
   - Index `-1` (every exercise is done): the target is the `Finish workout` button, scrolled
     with `scrollIntoView({ block: "nearest", behavior })`.
4. **Motion.** `behavior` is `"smooth"` unless `prefers-reduced-motion: reduce` matches, then
   `"auto"` (instant). The query is read when the scroll runs, not cached at mount. Where
   `window.matchMedia` is unavailable, `behavior` is `"auto"`.
5. **Focus.** With the scroll, focus moves to the target, with `{ preventScroll: true }` so the
   focus call adds no second scroll:
   - to the new current section's `h2`. Every section's `h2` gets `tabIndex={-1}`: focusable by
     script, no new tab stop. Its text, `id` and the region's accessible name do not change;
   - to the `Finish workout` button when every exercise is done (already a tab stop).
6. **Same rules for both triggers.** Timing, target, motion and focus are identical for the
   button and the automatic done.
7. **Test environment.** `vitest.setup.ts` installs, before each test, a no-op
   `Element.prototype.scrollIntoView` when jsdom lacks one, so existing tests that press
   `Mark exercise done` or check the last set keep passing. Tests of this feature replace it
   with a spy.
8. **Supersedes part of `session-current-exercise-focus`.** Its Scope item 5 ("Focus never moves
   and the page never scrolls because of this feature") still holds for the highlight itself;
   its criterion 3 no-scroll and keep-focus expectation is replaced by criterion 17 here. A
   dated note in that Brief records this.
9. **Documentation.** `docs/accessibility.md` gets a manual spot-check row, `PENDING`, for the
   scroll and focus move after the current exercise becomes done
   (`session-scroll-to-next-exercise`), covering both triggers, a screen-reader check and a
   reduced-motion check. `docs/codemap.md` lists any new file.

## Out of scope
- `session-edit-on-demand` (showing values read-only until edited).
- Any data change: no new field, no new edit type, no change to what `Mark exercise done`
  stores or to the automatic-done rule.
- Any change to accessible names, visible labels, styles or tokens. A focus ring on the heading
  comes from the existing global focus style; no new style is added.
- Scrolling on load, on returning to `/session`, or to keep the current exercise in view in
  any case other than Scope item 1.
- An announcement (live region) of the move; the focused heading is the announcement.
- A setting to turn the scroll off.

## Acceptance criteria
New tests go in a new file (suggested `components/SessionScreen.scroll.test.tsx`), rendering
`SessionScreen` against a real database as `SessionScreen.focus.test.tsx` does, with Push day
(Bench press with 3 sets, then Running) and, where a third exercise is needed, a fixture with
three. `components/SessionEditorView.focus.test.tsx` is not extended (279 of 300 lines).

1. **Button scrolls to the next exercise.** With Bench press current, pressing
   `Mark exercise done, Bench press` calls `scrollIntoView` exactly once, on the Running region
   (the spy's `this`), with `{ block: "start", behavior: "smooth" }` when reduced motion is not
   requested.
2. **Automatic done scrolls to the next exercise.** With Bench press current, checking `Done`
   for sets 1, 2 and 3 of Bench press calls `scrollIntoView` exactly once, after the third
   check, on the Running region with `{ block: "start", behavior: "smooth" }`; focus moves to
   the Running `h2`.
3. **A set check that does not complete the exercise: no scroll.** Checking `Done` for sets 1
   and 2 of Bench press calls neither `scrollIntoView` nor `window.scrollTo`, and focus stays on
   the set 2 checkbox.
4. **After the save, not before.** For both triggers, when `scrollIntoView` is called, the
   stored record already has Bench press `done: true`, and the Running region already has
   `aria-current="step"`.
5. **Uses the shared rule.** With three exercises where the second is already done and the
   first is current, pressing `Mark exercise done` on the first scrolls to the third (the first
   entry not done), not the second.
6. **Last exercise.** With every other exercise done and the last one current, pressing its
   `Mark exercise done` calls `scrollIntoView` once on the `Finish workout` button with
   `{ block: "nearest", behavior: "smooth" }`, and focus moves to `Finish workout`. Checking the
   last undone set of the last exercise does the same. Neither opens the finish dialog.
7. **Reduced motion.** With `window.matchMedia` stubbed so `(prefers-reduced-motion: reduce)`
   matches, criteria 1, 2 and 6 call `scrollIntoView` with `behavior: "auto"`. With
   `window.matchMedia` absent, `behavior` is also `"auto"`.
8. **Focus moves to the heading.** After criterion 1, `document.activeElement` is the Running
   `h2`. That `h2` has `tabIndex` `-1`, and the focus call is made with
   `{ preventScroll: true }` (spy on `HTMLElement.prototype.focus`).
9. **No new tab stop, names unchanged.** Every section `h2` has `tabindex="-1"`, none has a
   `tabindex >= 0`. Each region's accessible name is still the exercise name, and every button,
   checkbox and textbox keeps its accessible name.
10. **Failed save: no scroll.** With the store's `put` failing, pressing
    `Mark exercise done, Bench press` shows the save-failed alert, the record keeps
    `done: false`, `scrollIntoView` is not called and focus stays on the pressed button. The same
    holds when the failing action is the check of Bench press's last undone set: focus stays on
    that checkbox.
11. **Failed draft save: no scroll.** With a pending valid draft whose save fails, pressing
    `Mark exercise done` on the current exercise does not scroll and focus stays on the button.
12. **Not the current exercise: no scroll.** With Bench press current, pressing
    `Mark exercise done, Running` stores `done: true` for Running, does not call
    `scrollIntoView` and leaves focus on the pressed button. Likewise, with Bench press current,
    checking every set of a later exercise (which auto-marks it done) does not scroll.
13. **Reversals and other actions: no scroll.** Each of these calls neither `scrollIntoView` nor
    `window.scrollTo` and leaves focus where it was: `Mark exercise not done` on a done
    exercise; unchecking a set; `Add set`; `Remove last set` (including when it removes the only
    undone set and the entry becomes done); typing a value and leaving the field.
14. **Another window: no scroll.** A change to the stored record not made in this window (for
    example, writing Bench press `done: true` straight to the database) moves the highlight but
    calls no scroll and moves no focus.
15. **No data change.** Pressing `Mark exercise done` stores exactly one write with the same keys
    as before (as `session-current-exercise-focus` criterion 13 checks); the feature reads
    nothing new from or writes nothing new to the database.
16. **Axe.** `SessionScreen` has no axe violations after the scroll of criterion 1.
17. **Changes an earlier feature's test (authorised).** This feature changes behaviour that
    `session-current-exercise-focus` criterion 3 defined. In
    `components/SessionScreen.focus.test.tsx`, the test "criterion 3: checking every Done box of the current exercise moves the highlight,
    keeps focus and does not scroll" may change, and only in this way: its assertions that
    `document.activeElement` is the last checkbox and that `scrollIntoView` is not called are
    replaced by assertions that `scrollIntoView` is called once on the Running region and that
    focus is on the Running `h2`; the `window.scrollTo` not-called assertion may stay; its name
    may change to match. Its highlight and stored-record assertions stay as they are.
18. **Other existing tests unchanged.** No other assertion of an existing test changes. The only
    other shared change is the `vitest.setup.ts` stub of Scope item 7.
19. **Docs.** `docs/accessibility.md` has the `PENDING` manual row of Scope item 9.

## Edge cases
- **Double tap before the result shows.** Two presses of `Mark exercise done` on the same
  current exercise, before the label changes, store `done: true` twice (as today). At most one
  scroll and one focus move result per stored change; a second call to the same target is
  harmless but not required.
- **Fast set checks.** Checking sets 1, 2 and 3 quickly queues three actions; only the one whose
  stored result leaves the exercise done scrolls, once.
- **Reversed before the scroll.** If a later queued action (for example, unchecking a set of the
  exercise) has made it not done again by the time the screen shows the result, the exercise is
  current again: there is no scroll.
- **Focus moved away meanwhile.** If focus is no longer on the triggering control (the button,
  or the set checkbox for the automatic done) when the result shows, for example because the
  user tapped into a field, neither the scroll nor the focus move happens, so a field being
  typed in never loses focus.
- **Exercise marked done with sets still undone.** Scrolls like any other press: the button,
  not the sets, is what counts (`workout-session` scope item 5).
- **Set checked on an exercise already done** (sets were unchecked after `Mark exercise done`):
  the exercise is not current, so no scroll.
- **Session ended elsewhere (refused change).** No scroll; the screen shows what
  `workout-session` already defines.
- **Target already in view.** `scrollIntoView` is still called; the browser may not move.
  `block: "nearest"` on `Finish workout` usually means no movement.
- **Reduced-motion setting changed mid-session.** The next scroll uses the new setting.

## Open questions / assumptions
1. **Confirmed by the developer (2026-12-05): the automatic done scrolls too.** Checking the
   last undone set of the current exercise scrolls and moves focus exactly like the button.
   A set check that does not complete the exercise does not. This reverses Herald's earlier
   assumption and supersedes `session-current-exercise-focus` criterion 3's no-scroll and
   keep-focus expectation (criterion 17). `Remove last set` does not scroll even when it leaves
   the entry done (the developer listed it among the actions that do not scroll).
2. **Confirmed by the developer: after the last exercise, scroll to and focus
   `Finish workout`.** It is the next step and already the next tab stop after the last
   section. Pressing Enter on it only opens the confirmation dialog, so a stray second press
   finishes nothing.
3. **Confirmed by the developer: focus moves to the next section's heading** rather than
   staying on the triggering control. After a smooth scroll that control is off screen; leaving
   focus there would hide the focus indicator from sighted keyboard users (WCAG 2.4.7, 2.4.11),
   and screen-reader users would not learn that the view moved. The heading is the next item in
   reading order after the finished section (WCAG 2.4.3). `tabIndex={-1}` follows the existing
   pattern.
4. **Confirmed by the developer: scroll only when the exercise acted on was current.** Marking
   a later exercise done leaves the current one where it is, so there is no "next one".
5. **Confirmed by the developer: no scroll when focus has left the triggering control**
   (Edge cases). For the automatic done, the triggering control is the set checkbox.
6. **Confirmed by the developer: `block: "start"` for sections**, since nothing sticky sits at
   the top. If a sticky top bar is added later, sections need `scroll-margin-top`.
7. **Open, for Artificer: how the view learns the outcome.** `editor.act` returns `void`;
   making it report the outcome (or otherwise tying the action to the stored result) is a
   design choice for Artificer within ADR 0005. It must not add React state for drafts. For the
   automatic done, the view must tell a set check that completed the current exercise from one
   that did not, using the stored result and `findCurrentExerciseIndex`.
