## Proposal: Check suppressed files for line growth mechanically
- **Guild**: Code Style, "Violation baseline" ("What the tools do not see"); AI/Agents,
  "Guild maintenance" (`guildhall check`)
- **Logged by**: orchestrator, `/quest-forge session-set-row-icons` and
  `/quest-forge session-exercise-actions-icons` (storva), at Warden's suggestion
- **Gap**: The violation baseline forbids a file listed in `eslint-suppressions.json` from
  growing, but ESLint counts violations per file, not lines, so a listed file can grow and lint
  still passes. Only Warden's manual review catches it. In `session-set-row-icons` a
  Brief-approved test edit grew `components/SessionScreen.test.tsx` from 1191 to 1192 lines
  with every check green; Warden flagged it as blocking (W1) and it cost a full fix cycle
  (Artificer, Sentinel, Warden). In the next feature the orchestrator had to ask every agent
  to report before/after line counts by hand.
- **Proposed rule**: A blocking CI check compares, for each file listed in
  `eslint-suppressions.json`, its raw line count and its longest function against the base
  commit, and fails if either grew. `guildhall check` is the natural home (it already runs in
  CI and checks line limits); until it does, agents report before/after line counts for every
  listed file they touch.
- **Evidence**: storva, 2026-12-14: `session-set-row-icons` Warden finding W1 and fix cycle;
  2026-12-15: `session-exercise-actions-icons` Warden review raised it again as a recurring
  checklist gap; 2026-12-16: `rest-timer-countdown` Warden finding 1 (blocking) grew
  `components/SessionEditorView.tsx` 118 → 124 counted function lines, a third fix cycle.
  2026-12-17: `session-rest-read-only` Warden finding 2 (blocking) grew two listed test files
  (1417 → 1438, 1111 → 1125), a fourth fix cycle. The rule gives no command for "longest
  function"; Warden measured it with `eslint --rule 'max-lines-per-function: [error, 1]'` on
  the base content (`--stdin`) and the working tree, taking the largest count. That method,
  or a script running it, would make the check repeatable.
- **Generalization test**: Yes. Any Quest with a violation baseline (every adopted project,
  and any Quest that suppresses size rules) hits it the first time an approved edit touches a
  listed file.
- **Status**: accepted in part — guildhall 0.1.50 (2026-12-20). Code Style "Violation
  baseline": every editing agent reports counted lines and longest function, measured with a
  stated `eslint --stdin` command. No `guildhall check` step yet.
