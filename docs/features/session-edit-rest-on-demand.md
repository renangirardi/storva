# Feature Brief: session-edit-rest-on-demand

> Status: approved at Herald Checkpoint (2026-12-06).

## Context
Written by Herald (Feature Brief Mode) during `/quest-forge session-edit-rest-on-demand`.
Backlog entry: `docs/feature-backlog.md`, **session-edit-rest-on-demand**. It is slice 2 of
`session-edit-on-demand`; slice 1, `session-edit-sets-on-demand` (`done`), put each set's fields
behind a pencil. The developer asked for set, exercise and rest fields to appear only when an
edit icon is tapped. At slice 1's Checkpoint (2026-12-06) they approved this design: rest reads
`Rest 90s` on a line under the progress text, with its own pencil `Edit rest for <exercise>`,
reusing slice 1's toggle and test helper.

What exists today:
- `SessionExerciseSection` (`components/SessionExerciseSection.tsx`) renders, after
  `SessionExerciseProgress` (the `0 of 3 sets done` line and its markers), an always-visible
  `TextField` labelled `Rest (seconds)` with screen-reader context `for <exercise>`, so its
  name is `Rest (seconds) for <exercise>`. Its key is `sessionFieldKey({ kind: "rest",
  exerciseId })` (`rest-<exerciseId>`); its id comes from `fieldId(key)`. Its value is the
  draft text if `drafts[key]` has one, otherwise `String(entry.restSec)`; its error is
  `errors[key]`. Typing calls `onFieldInput({ kind: "rest", … })`, leaving it calls
  `onFieldBlur(key)`; `parseSessionField` turns valid text into a `rest` edit. Drafts live in the
  session editor (ADR 0005).
- Rest is whole seconds, `REST_MIN_SEC` 0 to `REST_MAX_SEC` 1800 (`lib/domain/exercise.ts`).
  `lib/domain/formatRestSeconds.ts` gives `rest 90s` (lower case, never minutes); history and
  the exercise summary use it.
- Slice 1's parts, all generic over a list of fields:
  - `lib/domain/onDemandFields.ts`: `OnDemandField`, `setFields`, `mustShowFields`,
    `pencilAction`;
  - `hooks/useOnDemandFields.ts`: open state, focus on open and close, and reveal requests;
  - `lib/platform/revealField.ts`: `revealAndFocus`, used by Finish workout for a hidden field;
  - `iconButtonStyle` in `styles/controls.ts`; `components/SessionSetValues.tsx` shows how they
    combine;
  - `testing/sessionFields.ts`: `openField`, `findOpenField`, `shownField`. `openField` derives
    the pencil as `Edit ` plus the text after `for ` in the field name.
- Over-limit baselines (`eslint-suppressions.json`): `SessionScreen.test.tsx` and
  `SessionScreen.saving.test.tsx` (`max-lines`); `SessionExerciseSection.tsx` and
  `SessionEditorView.tsx` (one function each over `max-lines-per-function`).

Likely touched: new `components/SessionRestValue.tsx` (name is Artificer's choice);
`lib/domain/onDemandFields.ts` (a `restFields(exerciseId)` beside `setFields`);
`lib/domain/formatRestSeconds.ts` (one new export); `components/SessionExerciseSection.tsx`
(the rest `TextField` block is replaced, so its function shrinks); `testing/sessionFields.ts`;
the test files criterion 6 names.

## Scope
1. **Read mode.** Under the progress line, each section shows `Rest <n>s` (for example
   `Rest 90s`), then the rest pencil. No rest textbox is rendered until the pencil is pressed.
2. **The pencil.** Same element and style as a set pencil (`iconButtonStyle`, `Icon name="edit"`,
   `aria-expanded`), named `Edit rest for <exercise>`.
3. **Same rules as a set row.** Starts closed; the pencil toggles it; opening focuses the field;
   closing leaves focus on the pencil; a draft or error forces it open; the pencil on an error
   focuses the field; the pencil with a valid draft saves, then closes; a failed save keeps it
   open; Finish workout reveals it. Open state is local, never stored.
4. **Reuse.** `useOnDemandFields`, `mustShowFields`, `pencilAction` and `revealAndFocus` are used
   as they are. The only domain addition is `restFields(exerciseId)`, returning the one `text`
   field with the rest key. No slice 1 module is renamed or changes behaviour.
5. **Test helper.** `testing/sessionFields.ts` learns the rest pencil's name (criterion 6).

## Out of scope
- Any change to the rest field's label, `inputMode`, validation, messages, saving, or its value
  while open; to `formatRestSeconds`'s output (history and summaries keep `rest 90s`); to the
  editor, ADR 0005 or the stored session.
- Showing rest as minutes (`1:30`), a pencil per exercise covering rest and sets, an "edit all"
  control, Escape, a Done or close button, `aria-controls`.
- Remembering open state across a reload, another window, or leaving the screen.
- Any change to set rows, `Finish workout`, `Discard workout`, section styles or scroll rules.

## Acceptance criteria
1. **Read mode and pencil.**
   - On `/session` with Push day (Bench press rest 90; Running), no textbox named
     `Rest (seconds) for …` is rendered on load, nor after a reload.
   - The Bench press region shows the text `Rest 90s`, from a new export in
     `formatRestSeconds.ts` (for example `formatSessionRest`). A unit test covers `Rest 0s` and
     `Rest 1800s`; `formatRestSeconds`'s existing tests pass unchanged.
   - Each section has one button named exactly `Edit rest for <exercise>`, `aria-expanded`
     `"false"` closed and `"true"` open, whose only content is the `lucide-pencil` `svg` with
     `aria-hidden="true"`, and whose `style.cssText` equals a set pencil's.
   - DOM order in a section: progress line, `Rest 90s`, rest pencil, (when open) the rest field,
     then the set list. The rest pencil in a dimmed section has the same `style.cssText` as in
     the current one; the `Rest 90s` text inherits `textMuted` there.
   - `SessionScreen` has no axe violations with every rest closed, or with Bench press's rest
     and set 2 of Bench press open together.
2. **Opening and closing.**
   - Pressing `Edit rest for Bench press` shows `Rest (seconds) for Bench press` with value
     `90` and focuses it. Pressing it again, with no draft or error, hides it, shows
     `Rest 90s`, and focus stays on the pencil.
   - Rest and set rows open and close independently: with Bench press's rest, set 1 of Bench
     press and Running's rest open, all three stay open; closing one leaves the others open.
   - While open, the field's label, `inputMode`, value, error message and `aria-describedby` are
     exactly as before this feature.
   - If the rest field goes while focus is inside it, focus moves to the rest pencil.
3. **No silent loss of a draft or an error.**
   - The rest is shown open, `aria-expanded="true"`, while `snapshot.drafts` or
     `snapshot.errors` has the rest key: invalid text, a pending valid value, a failed save,
     or a draft kept after a recovered read.
   - Pressing the rest pencil with an error keeps it open and focuses the field.
   - Pressing it with only a pending valid draft saves it (as a blur does); it closes once
     `Rest 120s` shows. If that save fails, it stays open and the existing save-failed alert
     shows.
   - With rest closed and `prepareFinish` returning the rest key, `Finish workout` opens it and
     focuses `Rest (seconds) for Bench press`: `SessionEditorView.test.tsx` "focuses the invalid
     field" passes unchanged.
4. **Reuse, nothing stored.**
   - The rest component uses `useOnDemandFields`, `mustShowFields` and `pencilAction` with
     `restFields(exerciseId)`, and `iconButtonStyle`. A unit test covers `restFields`. Slice 1's
     modules keep their names and exports, and their existing tests pass unchanged.
   - Open state is component state only; `createSessionEditor`, its snapshot and the stored
     session are unchanged (ADR 0005).
5. **Other controls unchanged.**
   - With every rest closed, `Done`, `Add set`, `Remove last set` and `Mark exercise done` work
     and store as today; a section marked done still shows `Rest <n>s` and an enabled pencil.
   - The rest pencil is never a scroll trigger. Every test in `SessionScreen.scroll.test.tsx`
     and `SessionScreen.scroll-guards.test.tsx` passes with only the changes criterion 6 allows;
     "does not scroll when focus moved into a field before the result showed" now opens
     Running's rest through the helper and must still pass.
   - No control gets `disabled`, `aria-disabled`, `inert` or `tabIndex`.
6. **Existing tests move to the shared helper, with no other assertion changed.**
   - `testing/sessionFields.ts`: for a name starting `Rest (seconds) for `, `openField` and
     `findOpenField` press `Edit rest for <exercise>`; every other name keeps slice 1's rule.
     Export names are unchanged.
   - Authorised lookup swaps, and nothing else:
     - `SessionScreen.saving.test.tsx` (about 47 rest lookups, already via `openField as
       textbox`): none change except `expect(document.activeElement).toBe(textbox(REST))`
       (about line 246), which becomes `shownField(REST)`.
     - `SessionScreen.saving.test.tsx`, exactly these 3 tests: "going to the background
       (criterion 5b) > keeps the stored text on screen until the field is left (point 5)";
       "Finish with drafts (criteria 11, 11a and 11b) > shows nothing about the end while this
       window's %s completes after the live update (point 9)" (both `it.each` cases); "another
       field of the same session > keeps a draft while another window changes other values".
       Each may open every rest field it uses with `openField`/`textbox` before its scenario
       starts, before any typing or mocked transaction. No assertion is changed or removed. The
       file's net line change is 0 or less: an added line is offset inside these 3 tests (for
       example by joining or reusing a lookup), never by changing an assertion.
       Amended 2026-12-06 (developer-approved): `openField` now presses the rest pencil, and the
       pencil moves focus into the field it opens; before this slice the lookup left focus
       alone. In these tests that focus move changed the scenario: leaving a field saves it, and
       in one test the save used up a `db.transaction` mock meant for Discard.
     - `SessionScreen.test.tsx` (about 16, already via `textbox`): only the `findByRole` of
       `Rest (seconds) for Bench press` after the remount (about line 337) becomes
       `findOpenField`.
     - `SessionExerciseSection.test.tsx` "hands rest changes to onFieldInput" (about line 129):
       `getByRole` becomes `openField`.
     - `SessionEditorView.focus.test.tsx` criterion 8: the loop that opens set 1 also opens
       `Rest (seconds) for <name>` with `openField` and the region scope; the `/^Rest/` lookup
       (about line 239) becomes `shownField` with the Overhead press region.
     - `SessionEditorView.test.tsx` "passes typing, leaving a field and actions to the editor":
       `screen.getByRole("textbox", { name: "Rest (seconds) for Bench press" })` becomes
       `openField(...)`; no assertion changes. Amended 2026-12-06 (developer-approved): this
       lookup was found at review.
     - `SessionScreen.scroll-guards.test.tsx` (2) and `testing/sessionScrollScreen.tsx`
       `control()` need no edit: `control("textbox", …)` already goes through `openField`.
   - Assertions that change because behaviour changes:
     - `SessionScreen.scroll.test.tsx` criterion 9 `NAMES`: the `textbox` entry is removed and
       replaced by an assertion that no textbox is rendered; `button` adds `Edit rest for Bench
       press` and `Edit rest for Running`.
     - `SessionScreen.on-demand.test.tsx` "criterion 1: the rest field stays shown in every
       section" (about lines 52-57) is deleted; this Brief's criterion 1 replaces it.
   - Lint passes with no new suppression: neither over-limit test file grows in lines, no
     function in `SessionExerciseSection.tsx` or `SessionEditorView.tsx` grows, and new code
     and new tests live in new files (for example `SessionRestValue.test.tsx` and
     `SessionScreen.rest-on-demand.test.tsx`).

## Edge cases
- **Rest of 0.** Allowed (`REST_MIN_SEC`); reads `Rest 0s`. 1800 reads `Rest 1800s`.
- **Exercise marked done.** The rest line and pencil stay and work, as other controls do.
- **Dimmed section.** `Rest <n>s` inherits `textMuted`; the pencil keeps `colors.text` and the
  same `style.cssText`; the open field matches the current section's (criterion 8 test).
- **Another window changes rest.** The read text updates from the live query (`Rest 45s`). An
  open rest stays open and shows the new value, or keeps its draft, as today.
- **Expired session.** The screen ends exactly as today (`workout-session` 19h); open state goes.
- **Rest open with set rows.** Independent toggles (criterion 2). Tab order follows DOM order:
  rest pencil, rest field, then the first set row.
- **Remount or reload with a draft kept.** The rest arrives open (criterion 3), not closed.

## Open questions / assumptions
No Guild covers these; Herald used judgment ("no Guild coverage — used judgment").
1. **`Rest 90s`, not `rest 90s`.** The approved design is capitalised; history keeps
   `formatRestSeconds`'s lower case. A new export shares the seconds rule, so both stay
   whole seconds.
2. **The pencil name is `Edit rest for <exercise>`** (approved design). It breaks slice 1's
   helper rule (`Edit ` + text after `for `), so the helper gets one explicit rest case.
3. **Rest sits between progress and sets,** where the field is today, not inside
   `SessionExerciseProgress`'s `<p>`, so that component is unchanged.
4. **Shared surfaces.** Slice 1 owns `testing/sessionFields.ts`, `iconButtonStyle`,
   `useOnDemandFields` and `onDemandFields.ts`; this slice adds to them without renaming.
   `formatRestSeconds.ts` stays `workout-history`'s; its existing output does not change.
   Nothing is stored, so there is no value range or deletion policy.
