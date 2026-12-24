## Proposal: An export checks its own file with the import's validator

**Guild**: Data
**Context**: the annex `client-side-persistence.md` validates a backup only when it is imported. A
file the app can't restore would be found out when the original data is already gone.
**Proposed rule**: before offering a backup file, the export runs the import's validator on the
final text. A file that fails is not offered, and the user is told. Records that can't go into the
file are listed for the user before the export, never left out silently.
**Evidence**: storva, `/quest-forge data-export`, 2026-12-24 (design; not built yet).
**Generalization test**: any app whose backup is a file the user keeps has the same risk, whatever
its data.
**Status**: open
