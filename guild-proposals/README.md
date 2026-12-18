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

- [Add an icon library through one decorative
  wrapper](2026-12-14-add-an-icon-library-through-one-decorative-wrapper.md) — UX/Frontend,
  "Accessibility baseline (WCAG AA)"; Security, "Dependencies"
- [Check suppressed files for line growth
  mechanically](2026-12-15-check-suppressed-files-for-line-growth.md) — Code Style, "Violation
  baseline"; AI/Agents, "Guild maintenance" — storva, 2026-12-15
- [Sticky bars reserve scroll padding so focus is never
  covered](2026-12-15-sticky-bars-reserve-scroll-padding.md) — UX/Frontend, "Accessibility
  baseline (WCAG AA)" — storva, 2026-12-15
- [A fixed or sticky bar reserves its space and sets scroll
  padding](2026-12-16-fixed-bars-reserve-space-and-scroll-padding.md) — UX/Frontend,
  "Accessibility baseline (WCAG AA)" — storva, 2026-12-16
- [Every code-writing Checkpoint runs every CI-blocking
  command](2026-12-16-checkpoints-run-every-ci-blocking-command.md) — Testing/QA,
  "Reporting at the Checkpoint"; Ops/Infra, "What blocks a deploy" — storva, 2026-12-16
- [An `act` flush that changes no assertion counts as test
  hygiene](2026-12-17-act-flushes-count-as-test-hygiene.md) — Testing/QA, "Hygiene-only
  edits" — storva, 2026-12-17
- [A Brief authorises test changes by subject, checked in both
  directions](2026-12-17-briefs-authorise-test-changes-by-subject.md) — Testing/QA, "Existing
  tests" — storva, 2026-12-17
- [Test helpers are renamed when their target
  changes](2026-12-17-retargeted-test-helpers-are-renamed.md) — Code Style, "Naming" — storva,
  2026-12-17
- [A Brief that seeds default records states when they are written and never
  return](2026-12-17-briefs-state-seed-lifecycle.md) — Product/Ideation, "Data and surfaces
  shared between features" — storva, 2026-12-17
- [Ship verifies after the deploy when the host auto-deploys on
  merge](2026-12-17-verify-after-auto-deploy-on-merge.md) — Ops/Infra, "What blocks a deploy";
  AI/Agents, "Orchestration model" — storva, 2026-12-17
- [Run the accessibility audit on production after a
  ship](2026-12-17-lighthouse-on-production-after-ship.md) — Ops/Infra, "CI/CD pipeline";
  UX/Frontend; Monitoring — storva, 2026-12-17
- [A Brief that shows a computed figure defines it fully, with a worked
  example](2026-12-18-briefs-define-computed-metrics-fully.md) — Product/Ideation, "Feature
  Brief format" — storva, 2026-12-18
