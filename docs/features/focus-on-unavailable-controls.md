# Feature Brief: focus-on-unavailable-controls

> Status: draft, waiting for the developer at the Herald Checkpoint, 2026-12-25.

Written by Herald (Feature Brief Mode). Backlog entry: `docs/feature-backlog.md`,
**focus-on-unavailable-controls**. It also resolves row 18 of `docs/conformance.md`.

## Title
Buttons keep focus while their save or delete runs.

## Context
Saving and deleting are part of the Quest Brief's "Plan" and "Review" capabilities. Today the button
just pressed gets the native `disabled` attribute while the action runs, so focus can drop to the
page body, and a keyboard or screen-reader user loses their place. The UX/Frontend Guild
("Controls that become unavailable while focused") asks for `aria-disabled` and a guard instead.

**What exists today** (read in the code on 2026-12-25; nothing was run):
- Native `disabled` is set in 13 places in 11 components, all listed in scope item 1. A search of
  every `.ts`, `.tsx` and `.css` file found no other, and no `:disabled` style.
- The saves, checks and confirmed deletes already ignore a second call through a ref. Three handlers
  have no such guard and rely on `disabled`: `Cancel` in `ConfirmDialog`, `Cancel` in
  `MuscleGroupRenameForm`, and `ask` in `useHistoryEntryDelete`.
- The app already uses `aria-disabled` with a guard in eight components, for example
  `SetsStepper` and `BackupSection`. `UnreadableMuscleGroupItem` has only the guard.
- These buttons set their colours inline, so `disabled` doesn't change how they look today.

Modules it touches (`docs/codemap.md`): `components/` and `hooks/useHistoryEntryDelete.ts`. No
`lib/`, store, route, text, token or dependency changes.

## Scope
1. **Replace native `disabled` with `aria-disabled="true"`** under the same conditions as today. The
   attribute is absent while the button is available.

   | Component | Buttons |
   | --- | --- |
   | `WorkoutForm`, `ExerciseForm` | `Save` |
   | `MuscleGroupAddForm` | `Add` |
   | `MuscleGroupRenameForm` | `Save`, `Cancel` |
   | `ConfirmDialog` | The confirm button and `Cancel` |
   | `DeleteWorkoutSection`, `UnreadableWorkoutItem` | `Delete workout` |
   | `DeleteExerciseSection`, `UnreadableExerciseItem` | `Delete exercise` |
   | `DeleteHistoryEntrySection`, `HistoryRowDelete` | `Delete from history` |

   `ConfirmDialog` also serves `Finish`, `Discard` and the muscle group deletes, so they change too.
2. **One action at a time.** While the action runs, activating the button again does nothing: by
   click, Enter, Space or, in the forms, Enter in a text field. The native attribute used to block
   that last one in the browser; now the submit handler's ref does.
   - The three handlers without a guard get one, on their busy state.
   - After a successful exercise or workout save, `Save` stays unavailable until the screen leaves,
     as today.
3. **Focus while the action runs** stays on the button that was pressed, or in the text field if
   Enter was pressed there.
4. **Focus when the action ends** goes where it goes today:

   | End | Focus |
   | --- | --- |
   | Save fails to write | Stays on `Save` or `Add` (new: it could be lost) |
   | Save is refused for a field in the exercise or workout form | That field |
   | Delete is blocked or its check fails | Stays on the Delete button (new: it could be lost) |
   | Check passes, dialog opens | `Cancel` |
   | Confirmed action fails or is blocked | The button that opened the dialog |
   | Rename saved | `Rename` of that row |
   | Group added | The `New muscle group` field |
   | List item deleted or session discarded | The heading, link or line its own Brief names |
   | The screen leaves | Not changed by this feature |
5. **The dialog while busy.** Focus stays on the pressed button inside the dialog. Both buttons and
   Escape do nothing. Focus stays trapped by `showModal()`, as today.
6. **What a screen reader gets.** The button stays focused with the state "disabled" (worded by the
   screen reader) and the same name. No new text or live region: results are still announced by the
   existing alerts, status lines and focus moves.
7. **The look doesn't change** (question 1): no muted style, and `styles/controls.ts` isn't touched.

**Documents changed with the code** (Artificer): `docs/conformance.md` row 18 becomes `done`, and
`docs/accessibility.md` gets one `PENDING` row with the manual checks of criterion 6.

## Out of scope
- **`unreadable-exercise-dialog-focus`** owns focus on `/exercises` when another window changes the
  record while its dialog is open.
- **`update-banner-focus-clearance`** owns a focused control hidden under the update banner.
- **`database-close-handling`** owns an action that never ends because the database closed.
- Buttons that already keep focus: the eight `aria-disabled` components, `Finish workout`,
  `Discard workout`, and the muscle group Delete buttons outside the dialog.
- Where focus goes on the next screen after a save or delete.
- `Saving...` texts, spinners, and locking the fields during a save.
- A lint rule against native `disabled`.

## Acceptance criteria
"Held" means that the test keeps the action pending for at least two animation frames, then lets it
end. The test DOM drops focus from a disabled button only at its next frame, so a shorter wait would
pass with today's code. Each held test must be seen failing on today's code.

1. **Saves keep focus.** For `Save` in the exercise, workout and rename forms, and for `Add`: with
   the button focused and the write held, it is still `document.activeElement`, has
   `aria-disabled="true"` and has no `disabled` attribute. If the write then fails, focus is still
   there, the existing alert shows and `aria-disabled` is gone.
2. **One write.** In those four forms, with the write held, a click, Enter and Space on the button,
   and Enter in a text field, make no second write. In the rename form, `Cancel` does nothing while
   the write is held, and works again after a failure.
3. **Delete buttons keep focus.** For `DeleteWorkoutSection`, `DeleteExerciseSection`,
   `UnreadableWorkoutItem` and `UnreadableExerciseItem`: with the check held, the button keeps focus
   and has `aria-disabled="true"`, and click, Enter and Space start no second check. When the check
   ends as blocked, the existing alert shows, no dialog opens and focus is still on the button. When
   it passes, the dialog opens with focus on `Cancel`.
4. **The dialog while busy.** With the confirmed action held, the pressed button keeps focus, and
   both buttons have `aria-disabled="true"` and no `disabled`. Click, Enter and Space on either
   button, and Escape, neither close the dialog nor call `onConfirm` or `onCancel` again. While a
   history delete is held, a click on `Delete from history` changes nothing. When the action fails,
   the dialog closes and focus is on the button that opened it.
5. **The unstable test.** `HomeUnreadableWorkouts.inProgress.test.tsx` is unchanged and passes 20 of
   20 runs under the kind of load that made it fail 16 of 20 (`data-export` note). Sentinel reports
   the numbers before and after. The permanent test is criterion 3's, for a blocked unreadable
   workout.
6. **Quality.**
   - Each changed form and the dialog pass `vitest-axe` while busy, and their buttons have the same
     inline style busy and available.
   - No component sets native `disabled`, and `eslint-suppressions.json` gets no new entry or higher
     count.
   - Manual, before or after shipping, on the Android phone with TalkBack: on a blocked delete, a
     failed or refused save and a confirmed delete, focus is not lost, the result is announced, and
     the short "disabled" state is not disturbing. With a keyboard, Tab stays in a busy dialog.

### Changes to existing tests
Authorised by subject: **assertions that read the native `disabled` property of a button in scope
item 1**. Each now reads `aria-disabled`: `"true"` where it expected `true`, absent where it
expected `false`. Everything else in those tests stays asserted, including the number of writes.
These are all of them, 18 assertions in 10 files in `components/`:

| File | Lines |
| --- | --- |
| `ConfirmDialog.test.tsx` | 132, 338 |
| `ConfirmedDiscardButton.test.tsx` | 127, 245 |
| `DeleteExerciseSection.test.tsx` | 284, 334 |
| `DeleteHistoryEntrySection.test.tsx` | 70 |
| `ExerciseForm.test.tsx` | 308, 321, 592, 611, 769 |
| `HistoryEntryScreen.repair.test.tsx` | 142 |
| `SessionEditorView.test.tsx` | 299 |
| `SessionEditorView.icons.test.tsx` | 102 |
| `WorkoutForm.test.tsx` | 680, 1205 |
| `WorkoutForm.unreadable-unseen.test.tsx` | 182 |

- **The ones that expect `false` must change too**, although they would still pass: they could no
  longer fail. Line 182 of the last file is also the wait for a second save to end.
- Test names and comments that say "disabled" may be reworded in the files above and in
  `Edit{Workout,Exercise}Screen.unreadable-delete.test.tsx` and
  `WorkoutList.unreadable-delete.test.tsx`.
- `EditWorkoutScreen.unreadable-delete.test.tsx` 165-167: the comment that explains why focus isn't
  asserted is replaced by that assertion.
- `WorkoutForm.item-icons.test.tsx` 100 stays: it is about the row buttons.

If any other test fails, Artificer reports it instead of changing it.

## Edge cases
- **A double tap before React renders** is stopped by the existing refs, as today. The new guards on
  the two `Cancel` buttons and `ask` use the rendered state, as `disabled` did.
- **A key held down.** Repeats are ignored while the action runs. After a failed save a repeat can
  try again, still one write at a time.
- **The browser closes a busy dialog itself**, which Chrome may do on a second Escape or Back even
  when the first was refused (not verified here). The action goes on, as today; focus returns to the
  opener, which can now hold it.
- **Escape in the rename field during its save** closes the form and the save goes on, as today.
- **Another window removes or damages the record during the action:** the control leaves the page
  and focus follows the rules of the Brief that owns that screen.
- **The action never ends:** the button stays focused and unavailable, and the user can still move
  on. In a dialog they can't close it, as today.
- **Function size.** `MuscleGroupRenameForm` has about 49 of 50 counted lines and no suppression, so
  the longer button tags need an extraction. The five components in `eslint-suppressions.json`
  (`ConfirmDialog`, both `Delete…Section` for exercises and workouts, `ExerciseForm` and
  `WorkoutForm`) already count 1 and stay at 1.
- **Test file size.** New tests go in new files: `ExerciseForm.test.tsx` and `WorkoutForm.test.tsx`
  are already over the limit.

## Open questions / assumptions
The Brief is written on the recommended answers. Only question 1 really needs the developer.

1. **[Developer] Keep the look unchanged while busy?** *Recommended: yes.* The Guild asks for a
   muted style, so this is a deviation. Its examples are lasting states, such as a stepper at its
   limit; here the state usually lasts a moment, so muting would make every save and delete flicker.
   The existing muted text on the orange button would also be only about 2:1 (estimated from the
   pairs in `docs/accessibility.md`). *Alternative:* follow the Guild with a muted style for filled
   buttons, which adds a style to `styles/controls.ts`, close to its size limit.
2. **Include `ConfirmDialog`, and with it `Finish` and `Discard`?** *Recommended: yes.* It is the
   same defect in one shared component. *Alternative:* leave it, and the confirm button still loses
   focus.
3. **Announce `Saving...` or `Deleting...`?** *Recommended: no.* It would be cut off by the result
   almost every time. *Alternative:* a polite live region per form and dialog.
4. **If the unstable test still fails after this change?** *Recommended:* this feature doesn't fix a
   second cause; the failure's name and output go to a new backlog entry.
5. **Also ignore Escape in the rename field during its save?** *Recommended: no*, as it isn't
   about focus. A save that fails after Escape goes unseen, as today. *Alternative:* guard it like
   `Cancel`.

**The unstable test: what is known.**
- Confirmed by reading: the test at lines 93-105 expects focus on Delete right after a blocked
  check. The button is `disabled` during that check. jsdom 31 moves focus off a disabled button at
  its next frame (about 17 ms), and nothing brings it back when the delete is blocked. So a check
  slower than a frame can fail the test, which fits failures under load. The other focus checks in
  the file wait for an explicit focus move.
- Confirmed in the CI logs (read by the orchestrator, 2026-12-25): the first attempts of `main` runs
  51711064595, 51680356704 and 51610191900, and of PR 60's run 51708915875, failed in that test,
  readable case. Focus was on `<body>` instead of the Delete button, as described above.
- Still to prove: that no second cause exists. Criterion 5 settles it.

Assumptions:
- **Size check: one Artificer pass.** Six criteria, no new `/lib` module or screen. The forms and
  the deletes could ship apart, but it is one small replacement repeated, and half of it would leave
  two behaviours in the app. *Set aside:* one slice for forms, one for deletes and the dialog.
- That a real browser drops focus here comes from the HTML standard and the Guild; it was not
  reproduced in Chrome on Android.
- How TalkBack announces a short `aria-disabled` change was not verified (criterion 6).
