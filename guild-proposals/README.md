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

- [Secret steps gated on the input check](2026-12-21-gate-secret-steps-on-input-check-outcome.md)
  — Security, Ops/Infra — storva, 2026-12-21
- [Limits cover architecture annexes](2026-12-21-size-limits-for-architecture-annexes.md)
  — Architecture, Code Style — storva, 2026-12-21
- [Prove a flaky-test fix](2026-12-22-prove-a-flaky-test-fix.md)
  — Testing/QA — storva, 2026-12-22
- [Coverage gate before QA tests](2026-12-23-coverage-gate-between-builder-and-qa.md)
  — Testing/QA — storva, 2026-12-23
- [Placing a cross-screen criterion test](2026-12-23-placing-a-cross-screen-criterion-test.md)
  — Testing/QA — storva, 2026-12-23
- [Wait on the subject's own output](2026-12-23-wait-on-the-subject-not-a-parallel-observer.md)
  — Testing/QA — storva, 2026-12-23
- [Prove the view is still stale](2026-12-23-prove-the-view-is-still-stale.md)
  — Testing/QA — storva, 2026-12-23
- [Every stored record has one screen](2026-12-24-every-stored-record-has-one-screen.md)
  — Data — storva, 2026-12-24
- [Confirm only while still asked](2026-12-24-ignore-confirm-after-dialog-closes.md)
  — UX/Frontend — storva, 2026-12-24
- [Test inputs outside the test DOM](2026-12-24-test-beyond-the-test-dom.md)
  — Testing/QA — storva, 2026-12-24
- [An export checks its own file](2026-12-24-export-checks-its-own-file.md)
  — Data — storva, 2026-12-24
- [A secret scan must cover what ships](2026-12-25-secret-scan-on-merge-push-scans-nothing.md)
  — Ops/Infra — storva, 2026-12-25
- [Busy is not a muted state](2026-12-25-busy-is-not-a-muted-state.md)
  — UX/Frontend — storva, 2026-12-25
- [Handle the native `close` event](2026-12-25-dexie-close-event-reopens.md)
  — Data — storva, 2026-12-25
- [An empty `act` does not flush effects](2026-12-25-empty-act-does-not-flush-effects.md)
  — Testing/QA — storva, 2026-12-25
- [A bar that can wrap is measured](2026-12-25-measure-a-bar-that-can-wrap.md)
  — UX/Frontend — storva, 2026-12-25
- [Force a timing window a test run skips](2026-12-25-force-the-race-the-test-dom-skips.md)
  — Testing/QA — storva, 2026-12-25
