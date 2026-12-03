# Guild proposals

Log improvement proposals discovered while building this Quest.
See the master spec, section 6, for the entry format and review flow.

<!-- Note: docs/spec.md (master spec, section 6) is not present in this
Quest's repository, so the entries below use a best-effort format
(Guild / Gap / Proposed rule / Evidence / Generalization test). Reformat
if section 6 prescribes a different shape. -->

Resolved entries: `guild-proposals-archive.md`.

## Proposal: A size limit for `docs/architecture.md`
- **Guild**: AI/Agents, "Size limits for agent-read markdown"
- **Logged by**: Loremaster, `/quest-adopt` upgrade (storva)
- **Gap**: The table has no row for `docs/architecture.md`, which agents read.
  storva's has 524 lines, 35 of them over 100 characters.
- **Proposed rule**: Add a row with a limit; confirmed deviations and resolved
  decisions move to ADRs.
- **Evidence**: storva `docs/architecture.md`.
- **Generalization test**: Yes. Every Quest has this file.

## Proposal: Codemap modules versus the flat default folders
- **Guild**: Architecture, "Codebase map and module granularity" and "Folder
  structure"
- **Logged by**: Loremaster, `/quest-adopt` upgrade (storva)
- **Gap**: "Folder structure" does not say whether `/components` and `/lib`
  are split by feature. A flat layout follows it, but then the map can only
  name layers, so it does not tell an agent which files a feature touches.
- **Proposed rule**: State when a default folder is split by feature, and how
  files shared by features are placed.
- **Evidence**: storva `docs/codemap.md`; `docs/conformance.md`, row 6.
- **Generalization test**: Yes. Any Quest with several features.
