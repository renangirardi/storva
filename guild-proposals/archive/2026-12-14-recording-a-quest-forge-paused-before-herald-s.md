## Proposal: Recording a `/quest-forge` paused before Herald's Checkpoint
- **Guild**: AI/Agents, `quest-progress-schema.md` and `/quest-forge`
- **Logged by**: Warden, `/quest-adopt` upgrade (storva)
- **Gap**: Nothing says how to record a forge paused before Herald's Checkpoint, for
  example so an upgrade can run: the backlog status, the `features[]` entry and the
  baseline. storva removed the entry and kept the draft Brief with a status line.
- **Proposed rule**: Define a paused state (or say to remove the entry), and say that
  resuming records the baseline again before Herald.
- **Evidence**: storva `docs/features/unreadable-exercise-at-finish.md`;
  `docs/conformance.md`, row 34.
- **Generalization test**: Yes. Any Quest whose upgrade interrupts a forge.
- **Status**: accepted — guildhall 0.1.46 (2026-12-14): remove the `features[]` entry,
  backlog back to `planned`, baseline recorded again on resume (AI/Agents,
  `quest-progress-schema.md`).
