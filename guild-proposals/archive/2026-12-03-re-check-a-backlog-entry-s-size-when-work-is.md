## Proposal: Re-check a backlog entry's size when work is deferred into it
- **Guild**: Product/Ideation, "Feature size: one Artificer pass"
- **Logged by**: Herald, `/quest-forge malformed-record-handling` (storva)
- **Gap**: Deferrals from Herald Checkpoints and upgrades are appended to an
  existing `planned` entry, but nothing re-checks the entry's size. It is only
  found to be too big when it is forged.
- **Proposed rule**: When a Checkpoint or upgrade defers work into an existing
  `planned` backlog entry, Herald re-checks that entry against "Feature size: one
  Artificer pass" and proposes the split then.
- **Evidence**: storva `docs/feature-backlog.md`, `malformed-record-handling` grew
  from three deferrals (`workout-session`, the 2026-12-03 upgrade,
  `workout-history`) and needed a four-way split at forge time, 2026-12-04.
- **Generalization test**: Yes. Any Quest that defers work into planned entries.
- **Status**: accepted — guildhall 0.1.44 (2026-12-14).
