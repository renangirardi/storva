## Entry: Border shorthand mixed with `unavailableButtonStyle` loses the outline colour

- **Logged by**: Herald, `/quest-forge session-exercise-actions-icons` (Feature Brief Mode).
- **What was observed**: `secondaryButtonStyle` (`styles/controls.ts`) sets the outline with
  the `border` shorthand, and `unavailableButtonStyle` overrides only the `borderColor`
  longhand. When a button goes unavailable and then available again, React clears the removed
  `borderColor`, which wipes the colour the shorthand set: the outline falls back to
  `currentColor` instead of `borderStrong`. `session-set-row-icons` hit the same defect in
  `iconButtonStyle` and fixed it with longhands. The same pattern is in
  `components/SetsStepper.tsx` (line 53-55), `components/WorkoutItemRow.tsx` (75-76),
  `components/WorkoutForm.tsx` (321-322, `Add exercise`), `components/ExercisePicker.tsx`
  (179 and 186, its own inline `border` shorthand) and `components/SessionExerciseSection.tsx`
  (85-86). Only the last is fixed by `session-exercise-actions-icons`; the others predate it
  in `done` features (`workout-management`), so this is an escaped defect.
- **Why it wasn't escalated as a Guild proposal**: the fix is a code change in features Herald
  is not forging. A Guild rule ("never mix a border shorthand with a longhand override in inline
  styles") may generalize, but it needs a decision on whether lint can enforce it first.
- **Suggested next step**: a small maintenance feature that moves `secondaryButtonStyle` (and
  `ExercisePicker`'s option style) to border longhands, updating `styles/controls.test.ts`
  line 24, with a round-trip test per caller. `workout-form-item-actions-icons` may cover
  `WorkoutItemRow` on its own.
- **Status**: reviewed 2026-12-14; backlog entry `secondary-button-border-longhands`.
  `WorkoutItemRow`'s Move up, Move down and Remove fixed by `workout-form-item-actions-icons`
  (2026-12-15). The rest is fixed by `secondary-button-border-longhands` (2026-12-22): the
  shared style (`SetsStepper`, its Sets stepper in `WorkoutItemRow` included, `WorkoutForm`)
  and `ExercisePicker`'s option (latent). It also fixes a fourth caller, `RestTimerButton`
  (latent), not listed above. The question of a Guild or lint rule stays open.
