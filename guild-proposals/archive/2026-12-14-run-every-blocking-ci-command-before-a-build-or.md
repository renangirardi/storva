## Proposal: Run every blocking CI command before a build or test Checkpoint
- **Guild**: Testing/QA, annex `regression.md` ("Suite" block); Ops/Infra, "What
  blocks a deploy"
- **Logged by**: Warden, `/quest-forge ui-palette-refresh` (storva)
- **Gap**: Artificer's and Sentinel's "Suite" blocks cover only tests, so a doc line
  over the markdown limit (`guildhall check .`) reached Warden and would have turned
  CI red.
- **Proposed rule**: Before their Checkpoints, Artificer and Sentinel run every
  blocking CI command, including `guildhall check .`, and report it in the Suite block.
- **Evidence**: storva `docs/conformance.md` line 38 (101 chars); Warden F1.
- **Generalization test**: Yes. Any Quest whose CI has non-test blocking checks.
- **Status**: accepted — guildhall 0.1.45 (2026-12-14).
