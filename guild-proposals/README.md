# Guild proposals

Candidate Guild rules found while building this Quest: a decision
that would apply the same way to five unrelated Quests. Rules:
`guilds/ai-agents/proposals-and-gaps.md`, "How the two logs are
stored" and "Logging a `guild-proposals/` entry".

- One file per entry, `YYYY-MM-DD-short-title.md`, at most 80 lines.
- Add its line under "Open entries" in the same step.
- Resolved entries move to `archive/` and leave the index.

Entry format:

    ## Proposal: <title>

    **Guild**: <affected Guild>
    **Context**: <what prompted it>
    **Proposed rule**: <the rule itself>
    **Evidence**: <Quest and date>
    **Generalization test**: <why it applies to other Quests>
    **Status**: open

## Open entries

Format: `- [Title](file.md) — <Guild> — <Quest, date>`

- [Examples in acceptance criteria must be storable
  data](2026-12-14-examples-in-acceptance-criteria-must-be-storable.md) — Product/Ideation, "Feature
  Brief format
- [Restore the time zone after a test that changes
  it](2026-12-14-restore-the-time-zone-after-a-test-that-changes-it.md) — Testing/QA, annex
  `test-techniques.md`
- [Hygiene-only edits to existing tests](2026-12-14-hygiene-only-edits-to-existing-tests.md) —
  Testing/QA, annex `regression.md`, "existing tests changed"
- [An empty runtime log is not proof of no
  errors](2026-12-04-an-empty-runtime-log-is-not-proof-of-no-errors.md) — Monitoring, post-deploy
  checks
- [Pull logs at once on short-retention
  plans](2026-12-04-pull-logs-at-once-on-short-retention-plans.md) — Monitoring, incident response
- [Pin the Node major in `engines` on Vercel](2026-12-14-pin-the-node-major-in-engines-on-vercel.md)
  — Ops/Infra, annex `vercel-preset.md`
- [A README section for what the app does
  now](2026-12-04-a-readme-section-for-what-the-app-does-now.md) — Documentation, README rules
- [Say which routes an automated accessibility audit
  covers](2026-12-14-say-which-routes-an-automated-accessibility-audit.md) — UX/Frontend,
  accessibility documentation
- [Re-check a backlog entry's size when work is deferred into
  it](2026-12-03-re-check-a-backlog-entry-s-size-when-work-is.md) — Product/Ideation, "Feature size:
  one Artificer pass"
- [`--silent` does not mute jsdom's virtual
  console](2026-12-14-silent-does-not-mute-jsdom-s-virtual-console.md) — Testing/QA, annex
  `regression.md`, "Running the suite"
- [Recording a `/quest-forge` paused before Herald's
  Checkpoint](2026-12-14-recording-a-quest-forge-paused-before-herald-s.md) — AI/Agents,
  `quest-progress-schema.md` and `/quest-forge`
- [Unit-test every design-token contrast
  pair](2026-12-14-unit-test-every-design-token-contrast-pair.md) — UX/Frontend, annex
  `default-tokens.md`; Testing/QA
- [Run every blocking CI command before a build or test
  Checkpoint](2026-12-14-run-every-blocking-ci-command-before-a-build-or.md) — Testing/QA, annex
  `regression.md` ("Suite" block); Ops/Infra, "What
- [Add an icon library through one decorative
  wrapper](2026-12-14-add-an-icon-library-through-one-decorative-wrapper.md) — UX/Frontend,
  "Accessibility baseline (WCAG AA)"; Security, "Dependencies"
- [Budget a client library's size per route, not per
  bundle](2026-12-14-budget-a-client-library-s-size-per-route-not-per.md) — Architecture,
  performance budgets; Ops/Infra
