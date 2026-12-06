# Feature Brief: session-edit-sets-on-demand

> Status: approved at Herald Checkpoint (2026-12-06).

Written by Herald (Feature Brief Mode) during `/quest-forge session-edit-sets-on-demand`.
Backlog entry: `docs/feature-backlog.md`, **session-edit-sets-on-demand**. It is slice 1 of
`session-edit-on-demand`, split at that feature's size check (2026-12-06). Slice 2,
`session-edit-rest-on-demand`, does the same for rest. This slice builds on `workout-session`
(fields, drafts, saving), `session-current-exercise-focus` (current and dimmed sections) and
`session-scroll-to-next-exercise` (scroll and its focus guard).

## Title
Edit sets on demand: on the in-progress session screen, each set row shows its values as plain
text with a pencil button. The set's load/reps or minutes/seconds fields appear only once the
pencil is pressed.

## Context
The developer's words, translated: "The set/exercise edit fields are exposed all the time, but I
won't always need to edit them. So I'd like them to appear only when I click edit. Maybe a small
edit icon next to each set/exercise/rest would work well. Think about how not to make this too
cluttered on the page." At the size check the developer approved one pencil per set row and one
for rest (slice 2), rather than one per exercise: a pencil per exercise would open up to 20 rows
at once and bring the clutter back.

**What exists today:**
- `SessionSetRow` (`components/SessionSetRow.tsx`) renders one `<li>` per set: a `Set <n>` line,
  then the fields, then a `Done` checkbox (`aria-label` `Done, set <n> of <exercise>`).
  - A load set has two `TextField`s, `Load (kg) for set <n> of <exercise>` (`inputMode`
    decimal) and `Reps for set <n> of <exercise>` (numeric).
  - A duration set has one `MinutesSecondsField`, with textboxes `Minutes for set <n> of
    <exercise>` and `Seconds for set <n> of <exercise>`.
  - Each field shows its draft text when it has one, otherwise the stored value, and its
    error from `errors[key]` (`sessionFieldKey`: one key per load, reps or duration field).
- `SessionExerciseSection` renders the `Rest (seconds) for <exercise>` field above the set list.
  This slice does not change it.
- Drafts live in the session editor outside React state (ADR 0005, `lib/db/createSessionEditor.ts`).
  Its snapshot gives the view `drafts` (text per field key: pending, invalid or failed) and
  `errors`. A blur saves a valid draft; `editor.act` saves pending drafts before an action.
  `Finish workout` focuses the first invalid field by its id (`workout-session` criterion 11).
- `components/Icon.tsx` reserves the `edit` name (lucide `Pencil`) for this feature. Icons are
  always `aria-hidden`; the accessible name belongs to the control (`ui-icons-navigation`,
  "Out of scope": the first icon-only control adds that variant with its own criteria).
- `lib/domain/formatHistoryEntry.ts` has a private `formatSetValue(set)`. It gives
  `10 kg x 10 reps` (`formatLoadKg` and `formatReps`) and `30:00` or `1:05:00` for a duration
  (`formatSeconds`).
- Size baseline (`eslint-suppressions.json`): `SessionScreen.test.tsx` and
  `SessionScreen.saving.test.tsx` are over `max-lines` (300). `SessionSetRow.tsx`,
  `SessionExerciseSection.tsx` and `SessionEditorView.tsx` each have one function over
  `max-lines-per-function` (50).

**Modules this likely touches** (`docs/codemap.md`):
- `components/SessionSetRow.tsx` (it shrinks: the field JSX moves out);
- new components for the existing fields and for the read value with its pencil;
- possibly a new hook in `hooks/` for open state and focus, which slice 2 reuses;
- `lib/domain/formatHistoryEntry.ts` (export only) and `styles/controls.ts`;
- new `testing/sessionFields.ts`, the test files named in criterion 6 and
  `testing/sessionScrollScreen.tsx`;
- `docs/accessibility.md` and `docs/codemap.md`.

## Scope
1. **Read mode.** A closed set row shows `Set <n>`, its stored value from `formatSetValue`
   (now exported, output unchanged), the pencil button and the `Done` checkbox. It renders no
   textbox. The value is plain text that screen readers read in order.
2. **The pencil.** A `<button type="button">` containing `<Icon name="edit" />`, named
   `Edit set <n> of <exercise>`, with `aria-expanded`. It uses a new icon-only style in
   `styles/controls.ts` (for example `iconButtonStyle`): at least `sizing.touchTarget` square,
   no border, transparent background, `colors.text`, existing tokens only. Slice 2 reuses it.
3. **Open and close.** Pressing the pencil toggles the row. Several rows can be open at once.
   Opening moves focus to the row's first field. Closing leaves focus on the pencil. There is no
   Escape handling and no separate Done or close button. Every row starts closed when the screen
   loads.
4. **No silent loss.** A row whose fields hold a draft or an error is always shown open. Open
   state is local UI state keyed by set id, never stored. The editor and its snapshot (ADR 0005)
   are unchanged.
5. **Everything else unchanged.** `Done`, `Add set`, `Remove last set`, `Mark exercise done`,
   scroll-to-next and its focus guard, the current and dimmed sections, and the rest field.
6. **Tests.** A shared helper, `testing/sessionFields.ts`, moves the existing set-field lookups
   behind the pencil (criterion 6). Slice 2 extends it for rest.

## Out of scope
- `session-edit-rest-on-demand` (slice 2): the rest field stays an always-visible field here, and
  every rest lookup in the tests stays as it is.
- A pencil per exercise, an "edit all" control, Escape to close, a Done or close button.
- Remembering which rows are open across a reload, another window, or leaving the screen.
- Any change to field labels, `inputMode`, validation, messages, saving, the editor, ADR 0005,
  the stored session, or `formatSetValue`'s output (history keeps its text).
- Any change to `Finish workout`, `Discard workout`, the section styles or the scroll rules.
- `aria-controls` on the pencil (Open question 4).

## Acceptance criteria
1. **Read mode.**
   - On `/session` with Push day (Bench press: three load sets of 10 kg x 10; Running: two
     duration sets of 30:00), no textbox named `Load (kg)…`, `Reps…`, `Minutes…` or
     `Seconds…` is rendered. Both `Rest (seconds) for …` textboxes are.
   - Set 2 of Bench press shows the text `10 kg x 10 reps`; set 1 of Running shows `30:00`.
     Each row's text comes from `formatSetValue`, exported from `formatHistoryEntry.ts`.
     A unit test covers `1 rep`, `12.5 kg` and `1:05:00`.
   - `Set <n>` and the `Done` checkbox are unchanged in each row.
   - After a reload every row is closed again, except rows under criterion 4.
2. **The pencil button.**
   - Each set row has one button named exactly `Edit set <n> of <exercise>`, with
     `aria-expanded="false"` when closed and `"true"` when open. Its only content is the pencil
     `svg` (`lucide-pencil`), with `aria-hidden="true"`.
   - Its inline style is the new icon-only style: `min-width` and `min-height` of at least
     `sizing.touchTarget`, and colour `colors.text`. It sits after the value and before the
     `Done` checkbox in DOM order. When the row is open, its fields come after the pencil and
     before `Done`.
   - The pencil in a dimmed section has the same `style.cssText` as in the current section
     (as `session-current-exercise-focus` criterion 8 requires for other controls).
   - `SessionScreen` has no axe violations with every row closed, or with one load row and one
     duration row open.
3. **Opening and closing.**
   - Pressing `Edit set 2 of Bench press` shows that row's `Load (kg)` and `Reps` fields and
     moves focus to `Load (kg) for set 2 of Bench press`. For a duration row, focus goes to
     `Minutes for set <n> of <exercise>`.
   - Pressing the pencil again, with no draft or error in the row, hides the fields and shows
     the value again. Focus stays on the pencil.
   - With set 1 and set 3 of Bench press and set 1 of Running open, all three stay open.
   - While open, labels, `inputMode`, values, error messages and `aria-describedby` are exactly
     as before this feature.
   - If a row closes while focus is inside its fields (criterion 4), focus moves to its pencil.
4. **No silent loss of a draft or an error.**
   - A row is shown open, with `aria-expanded="true"`, while `snapshot.drafts` or
     `snapshot.errors` has an entry for any of its field keys. That includes invalid text, a
     pending valid value, a failed save, and a draft kept after a recovered read
     (`workout-session` R5).
   - Pressing the pencil of a row with a field error keeps it open and moves focus to the first
     field with an error. For a duration error, that is the part `errors[key].parts` names first.
   - Pressing the pencil of a row with only a pending valid draft saves it, as any blur does.
     The row closes once the stored value shows. If that save fails, the row stays open and the
     existing save-failed alert shows.
   - `Finish workout` with an invalid field still focuses that field
     (`workout-session` criterion 11).
5. **Other controls unchanged.**
   - With every row closed:
     - checking `Done, set 1 of Bench press` stores it;
     - `Add set` adds a row that arrives closed, and open rows stay open;
     - `Remove last set` with the last row open removes the row and its draft, as today, and
       focus stays on the button;
     - `Mark exercise done` stores it.
   - Every existing scroll test in `SessionScreen.scroll.test.tsx` and
     `SessionScreen.scroll-guards.test.tsx` passes with only the changes criterion 6 allows.
     The pencil is never a scroll trigger, and opening a row before an action's result shows
     prevents the scroll (scroll Brief, assumption 5).
   - No control gets `disabled`, `aria-disabled`, `inert` or `tabIndex`. The current and dimmed
     sections render the same controls.
6. **Existing tests move to one helper, with no other assertion changed.**
   - New `testing/sessionFields.ts` exports:
     - `openField(name, scope?)` returns the textbox `name` if shown. Otherwise it presses the
       pencil whose name is `Edit ` plus the text after `for ` in `name` (`fireEvent.click`,
       synchronous), then returns the textbox.
     - `findOpenField(name, scope?)` is the async form, for a screen that is still loading.
     - `shownField(name, scope?)` never opens anything.
   - This criterion authorises these lookup swaps and nothing else:
     - In `SessionScreen.test.tsx` and `SessionScreen.saving.test.tsx`, remove the local
       `textbox()` and import `openField` in its place. `type()` and `replaceText` keep working
       through it. The `findByRole` of `Reps for set 1 of Bench press` after the remount, in
       "shows the last valid value after a reload, not the invalid text" (about line 483),
       becomes `findOpenField`.
     - Lookups inside a `document.activeElement` assertion become `shownField`, so the row must
       already be open: `SessionScreen.test.tsx` criterion-11 tests (about lines 719, 739, 752),
       `SessionScreen.saving.test.tsx` (about line 968).
     - `testing/sessionScrollScreen.tsx` `control("textbox", …)` and
       `SessionScreen.focus.test.tsx` `control()` delegate textboxes to `openField`.
       `SessionScreen.focus.test.tsx` criterion 9 (`within(region("Running"))`) uses
       `openField` with that scope.
     - `SessionEditorView.focus.test.tsx` criterion 8 looks up `Load (kg) for set 1 of …` with
       `openField` and the region scope.
     - `SessionSetRow.test.tsx` load, reps, minutes and seconds lookups use `openField`.
   - `SessionScreen.scroll.test.tsx` criterion 9 changes its expected `NAMES`:
     - `textbox` lists only `Rest (seconds) for Bench press` and `Rest (seconds) for Running`;
     - `button` adds `Edit set 1|2|3 of Bench press` and `Edit set 1|2 of Running`.
   - Rest-field lookups, `SessionEditorView.test.tsx` and `SessionExerciseSection.test.tsx` are
     unchanged. `queryByRole("textbox", { name: LAST_LOAD })` in `SessionScreen.saving.test.tsx`
     stays a plain query.
   - Lint passes with no new suppression:
     - neither over-limit test file grows in lines;
     - no function in `SessionSetRow.tsx`, `SessionExerciseSection.tsx` or
       `SessionEditorView.tsx` grows;
     - new code lives in new modules.

## Edge cases
- **Duration vs load.** A duration row shows one value (`30:00`) and opens two textboxes, focus on
  `Minutes`. A load row shows `10 kg x 10 reps` and opens `Load (kg)` then `Reps`.
- **Odd values.** `0 kg x 1 rep`, `12.5 kg x 8 reps`, `4:00:00`. A row always shows the stored
  value, because a row with a draft is open (criterion 4).
- **Set added while a row is open.** The new row arrives closed with its copied values, and open
  rows stay open. An open row keyed by set id never passes its state to a new set.
- **`Remove last set` while that row is open.** The row, its open state and its draft go, as
  today (`workout-session`). Focus stays on `Remove last set`.
- **Save failure.** The row stays open while its draft is `failed`, with the existing alert.
  Retrying works as today.
- **Another window changes the session.** Read values update from the live query. Open rows stay
  open. A row removed elsewhere disappears with its state; focus inside it is lost, as today.
- **Expired session.** The screen ends exactly as today (`workout-session` 19h). Open state is
  not kept.
- **Typing then tabbing.** Tab from `Reps` goes to that row's `Done`; the row stays open (scroll
  criterion 13 still passes).
- **Dimmed section.** Values inherit `textMuted` (6.0:1 on `surface`). The pencil keeps
  `colors.text`.

## Open questions / assumptions
These were confirmed by the developer on 2026-12-06, at the size check of
`session-edit-on-demand`. No Guild covers them; Herald used judgment.
1. **One pencil per set row, not per exercise.** Rest gets its own pencil in slice 2.
2. **Read format reuses history's `formatSetValue`,** including `x` rather than `×`, and `m:ss`
   for durations. The two screens read the same.
3. **No Escape, no Done or close button.** The pencil is the only toggle, and every row starts
   closed on load.
4. **Disclosure button without `aria-controls`.** `aria-expanded` alone conveys state; the
   fields come right after the pencil in DOM order.
5. **A row with a draft or an error is shown open,** a rule derived from the snapshot rather than
   stored state. Open state is local UI only.
6. **New rows arrive closed.**
7. **Shared surfaces.** This slice owns `testing/sessionFields.ts`, the icon-only button style
   and any open-state hook; slice 2 extends them without renaming. `formatSetValue` stays
   `workout-history`'s; a change to its output changes both screens. Nothing is stored, so there
   is no value range or deletion policy.
