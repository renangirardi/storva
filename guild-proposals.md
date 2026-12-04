# Guild proposals

Log improvement proposals discovered while building this Quest.
See the master spec, section 6, for the entry format and review flow.

<!-- Note: docs/spec.md (master spec, section 6) is not present in this
Quest's repository, so the entries below use a best-effort format
(Guild / Gap / Proposed rule / Evidence / Generalization test). Reformat
if section 6 prescribes a different shape. -->

Resolved entries: `guild-proposals-archive.md`.

## Proposal: The Lighthouse report can contain the bypass secret
- **Guild**: Ops/Infra, annex `pipeline-cases.md`, "Lighthouse on the Preview
  deployment"
- **Logged by**: Warden, `/quest-adopt` upgrade (storva)
- **Gap**: The recipe sends the bypass secret as an extra header and keeps the report
  as an artifact, but the report's settings contain that header. GitHub masks secrets
  in logs, not in artifacts. If `upload-artifact` skips hidden folders by default (not
  verified), `.lighthouseci/` is not kept, and adding `include-hidden-files` would
  publish the secret to whoever can download the artifact.
- **Proposed rule**: Keep the secret out of the report (or remove it before the
  upload), then say how the hidden folder is uploaded.
- **Evidence**: storva `lighthouserc.cjs`, `.github/workflows/accessibility.yml`;
  Lighthouse 13.6.0 `core/runner.js` (`configSettings`). Read, not run:
  `docs/conformance.md`, row 14.
- **Generalization test**: Yes. Any Quest using the recipe with protection on.

## Proposal: Confirmation line of an ADR moved from an approved document
- **Guild**: Documentation, "ADR format"
- **Logged by**: Warden, `/quest-adopt` upgrade (storva)
- **Gap**: When content already approved in another document moves to an ADR, the rule
  does not say which Checkpoint its "Confirmed by the developer" line names.
- **Proposed rule**: Name the Checkpoint that approved the move, and say where the
  content was first approved.
- **Evidence**: storva ADRs 0006-0010; `docs/conformance.md`, row 26.
- **Generalization test**: Yes. Any Quest that moves content to meet the 300-line limit.
