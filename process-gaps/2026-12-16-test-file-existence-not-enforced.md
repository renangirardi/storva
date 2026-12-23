## Entry: Test-file existence rule is not enforced by a script

- **Logged by**: Warden, `/quest-forge rest-timer-countdown` (review); logged by the
  orchestrator at the developer's request.
- **What was observed**: Testing/QA Guild, "Test types by layer", says a hook with logic of
  its own and a component with an `on*` handler prop or conditional rendering each need a
  matching test file, and that this is enforced by an automated (custom) script. This Quest
  has no such script. `hooks/useRestTimer.ts` shipped to review with no
  `useRestTimer.test.ts`, and six components with handlers have no own test file:
  `RestTimerButton`, `HistoryPager`, `SessionExerciseList`, `SessionLoadFields`,
  `WorkoutItemActions`, `WorkoutSavedLinks`. Only Warden's judgment caught it.
  (`RestTimerButton` got its test file in `secondary-button-border-longhands`.)
- **Why it wasn't escalated as a Guild proposal**: the Guild rule already exists; what is
  missing is this repo's tooling (or `guildhall check`) for it, plus a decision on whether
  behaviour covered by a parent component's tests counts.
- **Suggested next step**: a maintenance feature adding a CI script that lists hooks and
  handler-taking components without a sibling `*.test.ts(x)`, with an allowlist for the six
  existing gaps (a violation baseline), or record them as deviations in `docs/conformance.md`.
- **More evidence**: same feature, fix pass: extracting the Finish block created
  `hooks/useFinishFlow.ts` and `components/SessionEditorActions.tsx` with no own test file;
  their behaviour is fully covered by `SessionEditorView.test.tsx` (Warden finding 13,
  accepted as-is by the developer).
- **Status**: logged, not yet reviewed.
