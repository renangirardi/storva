## Proposal: A Brief that seeds default records states when they are written and never return

- **Guild**: Product/Ideation, `guilds/product-ideation/feature-brief-mode.md` ("Data and
  surfaces shared between features")
- **Logged by**: Herald, `/quest-forge muscle-group-management` (storva), revision pass
- **Gap**: The rule makes the owning Brief state value ranges and a deletion policy, but says
  nothing about records the app creates itself (a default list). Left unstated, each agent
  guesses: seed on every start when the store is empty (deleted defaults come back), seed
  only on upgrade (fresh installs get nothing), or seed again on import.
- **Proposed rule**: A Brief that ships default records states: (1) exactly when they are
  written (fresh store, upgrade of an existing one, or both) and that this happens once;
  (2) whether a deleted or edited default is ever re-created (default: never); (3) whether
  defaults are marked as such or are ordinary records (default: ordinary); (4) what an
  import does with them (default: replaces them, never seeds); (5) that every default passes
  the record's own schema.
- **Evidence**: storva, 2026-12-17: the developer asked for eleven default muscle groups at
  Herald's Checkpoint; the Brief had to define all five points before Artificer could start.
- **Generalization test**: Yes. Any Quest with default categories, tags, templates or
  settings stored as records hits the same choices, whatever the domain or storage.
- **Status**: accepted — guildhall 0.1.52 (2026-12-20).
