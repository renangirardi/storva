## Proposal: Say how a coverage gate is reported before QA writes the tests

**Guild**: Testing/QA
**Context**: Artificer must run every CI-blocking command, and CI blocks on a
coverage threshold. `regression.md` keeps coverage for the steps that report
it (Sentinel, Quartermaster) and lets no Checkpoint pass with a failing CI
command. New logic has no tests of its own until Sentinel runs, so the gate
fails at Artificer's Checkpoint.
**Proposed rule**: At Artificer's Checkpoint the coverage command is run and
reported, and a shortfall confined to the code the feature added is marked
"pending Sentinel" instead of blocking. Sentinel's Checkpoint requires the
gate to pass.
**Evidence**: storva, `unreadable-exercise-list`, 2026-12-23 (`lib/**` lines
98.3% against 99%, with all tests passing).
**Generalization test**: Any Quest with a coverage threshold and a separate
builder and QA step meets this on every feature that adds logic.
**Status**: open
