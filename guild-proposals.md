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

## Proposal: Jobs after a skippable job need a condition
- **Guild**: Ops/Infra, annex `pipeline-cases.md`
- **Logged by**: Artificer, `/quest-adopt` upgrade (storva)
- **Gap**: It says jobs that `need` steps 1-2 must still run, but not that a job with
  no `if` is also skipped when an indirect `needs` was (GitHub's `success()`), so
  Build needs its own condition. Also: "Committing directly to `main`" checks every
  pushed commit, which a merged Dependabot commit fails.
- **Proposed rule**: Every job after a skippable one states a condition. Say whether
  a merged Dependabot pull request's commits are exempt on `main`.
- **Evidence**: storva `.github/workflows/ci.yml` (Build), not yet seen running on
  GitHub; three storva Dependabot commits fail commitlint.
- **Generalization test**: Yes. Any Quest that uses the pipeline.

## Proposal: Round the coverage ratchet down
- **Guild**: Ops/Infra, "Regression gates"
- **Logged by**: Artificer, `/quest-adopt` upgrade (storva)
- **Gap**: `autoUpdate: true` writes the exact figure, e.g. 99.12. Coverage may differ
  between a developer's Node and CI's, so an exact threshold may fail CI.
- **Proposed rule**: `autoUpdate` may be a function that rounds down.
- **Evidence**: storva `vitest.config.mts`; a CI difference was not observed.
- **Generalization test**: Yes. Any Quest with the ratchet.
