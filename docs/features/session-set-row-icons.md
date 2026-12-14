# Feature Brief: session-set-row-icons

> Status: approved at Herald Checkpoint (2026-12-14).

Written by Herald (Feature Brief Mode) during `/quest-forge session-set-row-icons`.
Backlog entry: `docs/feature-backlog.md`, **session-set-row-icons**. It is one of four UI
adjustments the developer requested on 2026-12-14. It builds on `session-edit-sets-on-demand`
(the set row's read value and its pencil), `session-edit-rest-on-demand` (the rest pencil, which
must look exactly like a set pencil), `session-current-exercise-focus` (current and dimmed
sections), `ui-icons-navigation` (`components/Icon.tsx`) and `ui-palette-refresh` (tokens).

## Title
Set row icons: on the in-progress session screen, each set row's Done becomes an icon toggle next
to the Edit pencil. Both controls show clearly whether they are on or off.

## Context
The Quest Brief's "Train" and "Look" goals: the screen used set by set during a workout should be
quick to scan and friendly. The developer's words, translated: "On the workout in progress, make
the set rows friendlier. Maybe join the done and edit buttons. Turn done into an icon, as edit
is. In edit mode, change the button's style when edit is selected or not, to catch the user's
eye. It can be a filled or outlined icon, or a change of the icon's background colour. Same for
done."

**What exists today:**
- `SessionSetRow` (`components/SessionSetRow.tsx`) renders one `<li>` per set:
  - a `Set <n>` line;
  - `SessionSetValues` (`components/SessionSetValues.tsx`): a flex line with the value text
    (`formatSetValue`, for example `10 kg x 10 reps` or `30:00`) and the pencil button, then the
    fields below it while the row is open;
  - last, a `<label>` with the visible text `Done` that wraps a native
    `<input type="checkbox">` (`aria-label` `Done, set <n> of <exercise>`, `checked` from
    `set.done`, 24 px box). The label is the 48 px touch target.
- The pencil is a `<button type="button">` named `Edit set <n> of <exercise>`, with
  `aria-expanded`, holding only `<Icon name="edit" />`. It uses `iconButtonStyle`
  (`styles/controls.ts`): at least 48 px square, no border, transparent background,
  `colors.text`. Its look is the same whether open or closed. A row with a draft or an error
  is held open (`session-edit-sets-on-demand`, criterion 4).
- The rest pencil in `components/SessionRestValue.tsx` (`Edit rest for <exercise>`) uses the
  same `iconButtonStyle`. `SessionScreen.rest-on-demand.test.tsx` (lines 66-70) asserts its
  `style.cssText` equals a set pencil's.
- `Icon.tsx` names 13 icons. None is a check mark.
- Tests find Done everywhere as `getByRole("checkbox", { name: "Done, set <n> of <exercise>" })`
  and read `.checked` (19 files, more than 40 lookups). They include
  `testing/sessionScrollScreen.tsx` `control("checkbox", …)`, the strict-mode test, and the
  scroll tests' expected `NAMES`.
- The section header's `Done` pill is a `<span>` found by `getByText("Done", { selector: "span" })`.
  This feature does not touch it.
- Contrast (`styles/tokens.ts`): `borderStrong` is about 3.2:1 on `surface` and 3.6:1 on
  `background`. `primary` is only about 2.9:1 on `surface`, so it can't be a state fill there.

**Modules this likely touches** (`docs/codemap.md`):
- `components/SessionSetRow.tsx` and `components/SessionSetValues.tsx` (the Done control moves
  onto the value line), possibly a new `components/SessionSetDone.tsx`;
- `components/Icon.tsx` (a new `done` name);
- `styles/controls.ts` (the off and on looks of the icon button);
- `components/SessionRestValue.tsx` (it takes the shared pencil look);
- the test files named in criterion 6;
- `docs/accessibility.md` and `docs/codemap.md`.

## Scope
1. **Done as an icon toggle.** Done stays a native `<input type="checkbox">` with the same
   `aria-label` (`Done, set <n> of <exercise>`), `checked` and change handler. Its visible text
   `Done` and its wrapping `<label>` go. The checkbox itself is the visible box: at least
   `sizing.touchTarget` square, with no native tick (`appearance: none`). A new `done` icon
   (lucide `Check`, `aria-hidden`, `pointer-events: none`) is drawn centred over it.
2. **One line of controls.** A set row's value line reads, in DOM and visual order: the value
   text, the Edit pencil, then Done. When the row is open, its fields come after Done, below the
   line. `Set <n>` stays above.
3. **Off and on looks.** Both icon controls share one look per state, in `styles/controls.ts`.
   Only existing tokens are used.
   - **Off** (Edit closed; Done unchecked): transparent background, a 1 px `borderStrong`
     border, icon in `colors.text`.
   - **Edit on** (`aria-expanded="true"`, including a row held open by a draft or an error):
     `colors.text` fill and border, icon in `colors.background`.
   - **Done on** (checked): `colors.success` fill and border, icon in `colors.background`.
   The difference between off and on is an outline against a solid fill, not a change of hue
   alone. The state is also exposed to assistive tech: `aria-expanded` on Edit and `checked`
   on Done, as today.
4. **The rest pencil follows.** `Edit rest for <exercise>` takes the same off and on looks, so it
   still looks exactly like a set pencil (`session-edit-rest-on-demand`, criterion 1).
5. **Everything else unchanged.** Names, roles, opening, closing and focus of the pencil;
   storing Done; the section's `<d> of <n> sets done` line and `Done` pill; scroll-to-next and
   its focus guard; the current and dimmed section styles.

## Out of scope
- `session-exercise-actions-icons`: `Add set`, `Remove last set` and `Mark exercise done` keep
  their look here. That feature may reuse this feature's `done` icon and its off and on looks.
- `session-progress-bar` and `workout-form-item-actions-icons`.
- Hover, active or pressed-down styles, and any animation or transition.
- Making Done a `<button aria-pressed>` or a `role="switch"` (Open question 1).
- Putting `aria-pressed` on Edit. It is a disclosure button, and `aria-expanded` already gives its
  state. Using both would tell assistive tech two different things.
- Any change to accessible names, field labels, validation, saving, the session editor
  (ADR 0005), the stored session or `formatSetValue`'s output.
- Any new colour token, or a change to an existing token's value.

## Acceptance criteria
1. **Done is an icon checkbox.** On `/session` with Push day (Bench press: three load sets of
   10 kg x 10; Running: two duration sets of 30:00):
   - Each set row has exactly one `checkbox` named exactly `Done, set <n> of <exercise>`. It is
     an `HTMLInputElement` of type `checkbox`, and `.checked` matches the stored `set.done`.
   - The row renders no visible text `Done` and no `<label>` for it. `getAllByText("Done")`
     inside a set's `<li>` finds nothing.
   - Each row contains one `svg` with class `lucide-check` and `aria-hidden="true"`, after the
     checkbox in DOM order. `Icon.tsx` maps the new name `done` to lucide `Check`, and none of
     the 13 existing names change.
   - Clicking the checkbox, or pressing Space with it focused, stores the set as done, and
     again as not done. This is the same edit as today (`SessionSetRow.test.tsx`
     "reports the Done checkbox…", `onDoneChange(true)`).
2. **Order and layout.**
   - In each `<li>`, DOM order is: `Set <n>`, the value text, `Edit set <n> of <exercise>`,
     `Done, set <n> of <exercise>`, then (when open) the row's first field.
   - The value text, the pencil and the checkbox share one parent element whose inline style
     has `display: flex` and `align-items: center`.
   - With set 1 of Bench press open, Tab from `Reps for set 1 of Bench press` moves focus to
     `Edit set 2 of Bench press`, and set 1 stays open.
   - At a 320 px viewport (manual check, `docs/accessibility.md`): the value line has no
     horizontal scroll, and `12.5 kg x 8 reps` with both controls fits on one line or wraps
     the text, never a control.
3. **Off and on looks.**
   - Edit closed and Done unchecked: inline `backgroundColor` is `transparent`, the border is
     1 px `solid` `toRgb(colors.borderStrong)`, and the icon `svg` has
     `stroke` = `colors.text`.
   - Pressing `Edit set 2 of Bench press`: the pencil has `aria-expanded="true"`, inline
     `backgroundColor` and `borderColor` = `toRgb(colors.text)`, and the icon `stroke` =
     `colors.background`. Pressing it again (no draft or error) restores the off look.
   - A row held open by an invalid draft (`Reps` = `x`) shows the Edit-on look.
   - Checking `Done, set 1 of Bench press`: inline `backgroundColor` and `borderColor` =
     `toRgb(colors.success)`, and the `lucide-check` `stroke` = `colors.background`.
     Unchecking restores the off look.
   - The same state gives the same `style.cssText`. That holds for a set pencil and the rest
     pencil (both closed, then both open), and for a control in the current section and one in
     a dimmed section.
   - `docs/accessibility.md` records the contrast of each pair, all at least 3:1:
     - `borderStrong` against `surface` and `background`;
     - `colors.text` and `success` fills against `surface` and `background`;
     - each on-state icon against its fill;
     - `colors.text` icons against `surface` and `background`.
4. **Accessibility.**
   - The checkbox and both pencils each have inline `min-width` and `min-height` of at least
     `sizing.touchTarget` (48).
   - Neither control sets `outline: none` or `outline: 0` inline, so the browser's focus ring
     shows.
   - The pencil keeps `aria-expanded` and gets no `aria-pressed`. The checkbox gets no
     `aria-pressed`, `role` or `aria-checked`: its native `checked` state is what assistive
     tech reads.
   - `SessionScreen` has no axe violations in these states:
     - every row closed and undone;
     - set 1 of Bench press done and open;
     - one duration row open with a field error.
   - `docs/accessibility.md` gets a manual-check row (PENDING) covering:
     - with a screen reader, Done announced as "Done, set 2 of Bench press, checkbox,
       not checked / checked";
     - the pencil's expanded and collapsed state;
     - the focus ring visible on both controls, at 320 px.
5. **Behaviour unchanged.**
   - Every existing test of Done's storage, scroll-to-next, the focus guard, the section's
     `<d> of <n> sets done` line, the `Done` pill and `Mark exercise done` passes with only the
     changes criterion 6 lists.
   - `SessionScreen.scroll.test.tsx` criterion 9 `NAMES` is unchanged.
   - No control gets `disabled`, `aria-disabled`, `inert` or `tabIndex`.
6. **Existing tests: these changes only.** This feature changes behaviour that
   `session-edit-sets-on-demand` defined (the pencil sits before the fields and they sit before
   Done; the pencil has no border; Done has a visible `Done` label). These are the only
   assertions it changes:
   - `SessionScreen.test.tsx`, "names each Done checkbox…" (lines 239-244):
     - still asserts the name `Done, set 2 of Bench press`;
     - `closest("label")?.textContent` being `Done` becomes: no `<label>`, and the checkbox's
       `labels` is empty.
   - `SessionSetValues.test.tsx`, "sits after the value and before Done; open fields sit between
     it and Done" (lines 74-89): the expected order becomes value, pencil, checkbox, `Load`,
     `Reps`, and the test is renamed to match.
   - `SessionScreen.on-demand-drafts.test.tsx`, "Tab from Reps goes to that row's Done…"
     (lines 162-173):
     - the focus target becomes `pencil("set 2 of Bench press")`;
     - `isOpen("set 1 of Bench press")` stays asserted.
   - `SessionSetValues.test.tsx` "is at least a 44 px touch target, in the text colour"
     (lines 65-72) stays as is: a closed pencil is still `colors.text`.
   - `SessionScreen.rest-on-demand.test.tsx` lines 66-70 and 221-226 stay as they are.
   - `SessionRestValue.test.tsx` (line 56): the rest pencil's `borderStyle` becomes `solid`, not
     `iconButtonStyle.border`, since the off look adds an outline (added at Artificer Checkpoint).
   - `Icon.test.tsx`: the `ICON_CLASSES` table gains `["done", "lucide-check"]` and its count
     becomes 14, which the `IconName` exhaustiveness check requires (added at Artificer
     Checkpoint).
   - Every `getByRole("checkbox", …)` lookup and every `.checked` read stays as it is.
   - Lint passes with no new suppression. Neither over-limit test file grows. No function in
     `SessionSetRow.tsx`, `SessionExerciseSection.tsx` or `SessionEditorView.tsx` grows.

## Edge cases
- **Done and open together.** A done row can be opened and edited. Both controls show their on
  looks side by side; each keeps its own colour (`colors.text` against `success`).
- **A row held open by a draft or an error** shows Edit on even though the user never pressed it.
  That is the truth: its fields are shown.
- **Unchecking a set of a done exercise** turns the row's Done off and clears the entry's done
  flag, as today. The section's `Done` pill goes; this feature doesn't change that.
- **Added set.** It arrives closed and copies the previous set's values, with Done off
  (`workout-session`), so both controls show the off look.
- **Dimmed section.** Inherited text turns `textMuted`; both controls keep their own colours, as
  `session-current-exercise-focus` criterion 8 requires.
- **Long values or a narrow screen.** `1:05:00` or `12.5 kg x 8 reps` at 320 px: the controls never
  shrink below 48 px (`flexShrink: 0`). The text wraps first.
- **Forced-colours or high-contrast mode.** The native checkbox and button keep their system
  borders and focus ring, so state still shows through `checked` and `aria-expanded`. No extra
  styling is required (manual check only).
- **Double tap on Done.** Two taps give two edits, ending where they started, as today.

## Open questions / assumptions
No Guild covers these product calls; Herald drafted each with a default for the developer to
confirm or override at the Checkpoint.
1. **Done stays a native checkbox drawn as an icon, not a `<button aria-pressed>`.** Assistive
   tech hears the same thing ("checkbox, checked" against "toggle button, pressed"), and every
   one of the more than 40 lookups by role `checkbox` in 19 test files stays as it is. Set
   aside: `<button aria-pressed>`, which would rewrite those lookups (Herald judges it a second
   Artificer pass of test churn for no user-visible gain), and `role="switch"`, which reads as
   on/off settings rather than a task done.
2. **The colours of the on looks.** Done on: `success` fill, which means "done". Edit on:
   `colors.text` fill, a neutral inverted look. Set aside: `primary` (about 2.9:1 on
   `surface`, under the 3:1 floor) and `accentWorkouts` for Edit on (about 9:1). The amber fill
   would repeat the current section's outline colour inside it.
3. **Off look has a `borderStrong` outline** on both controls, so an unchecked Done reads as an
   empty box rather than a bare tick that could look already done. It also changes the pencil:
   `session-edit-sets-on-demand` gave it no border.
4. **The rest pencil takes the same looks** (Scope 4). It isn't a set-row control, but
   `session-edit-rest-on-demand` criterion 1 requires it to look exactly like a set pencil.
   Leaving it out would break that approved criterion. Set aside: changing that criterion so
   only set pencils get state styling.
5. **Visible `Done` text is removed,** as the developer asked ("turn done into an icon as edit
   is"). The accessible name still starts with `Done`. WCAG 2.5.3 doesn't apply to a control
   with no visible text label.
6. **Icon: lucide `Check`** for Done, on and off, with fill against outline as the state cue.
   Set aside: swapping icons by state (`Circle` / `CircleCheck`), which changes shape and
   colour at once and needs two new icon names.
7. **Shared surfaces.**
   - This feature owns:
     - the `done` icon name;
     - the off and on icon-button looks in `styles/controls.ts`, which extend
       `iconButtonStyle` (owned by `session-edit-sets-on-demand`) without renaming it.
   - `session-exercise-actions-icons` and `workout-form-item-actions-icons` may reuse them as
     they are.
   - Nothing is stored, so there is no value range or deletion policy.
