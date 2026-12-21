## Proposal: Test helpers are renamed when their target changes

- **Guild**: Code Style, "Naming"
- **Logged by**: orchestrator, `/quest-forge session-rest-read-only` (storva), at Warden's
  suggestion and the developer's request
- **Gap**: The naming rule does not say it applies to test helpers and local test variables.
  When tests are retargeted from a removed field to another one with assertions kept, the old
  names stay: `typeRest`, `restKey` and `const REST` ended up pointing at a load field. The
  next reader is misled about what the test exercises.
- **Proposed rule**: The naming rule applies to test code too. When a retarget changes what a
  helper, key or constant points at, rename it in the same change, and the Checkpoint confirms
  no name still describes the old target.
- **Evidence**: storva, 2026-12-17: `session-rest-read-only` Warden finding 3 (about 142
  stale `rest` names across component, hook and lib tests) and re-review finding N2 (three
  left after the first rename pass, one naming set 2 for set 1). Each took a fix cycle.
- **Generalization test**: Yes. Any Quest that retargets existing tests during a refactor or
  removal hits it, whatever the language or domain.
- **Status**: accepted — guildhall 0.1.50 (2026-12-20).
