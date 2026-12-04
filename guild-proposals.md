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

## Proposal: Examples in acceptance criteria must be storable data
- **Guild**: Product/Ideation, "Feature Brief format — Feature Brief Mode's output"
- **Logged by**: Sentinel, `/quest-forge workout-history` (storva)
- **Gap**: A criterion's concrete example used timestamps with UTC offsets, which the
  stored schema refuses (it accepts `Z` only), so the criterion's own record could
  never pass. No rule asks Herald to check examples against the stored data shape.
- **Proposed rule**: Every concrete example in an acceptance criterion is data the
  stored schema accepts; data the schema refuses belongs in an edge case that says so.
- **Evidence**: storva `docs/features/workout-history.md` criterion 27 (before the
  fix), `lib/domain/workoutSession.ts` (`z.iso.datetime()`); Sentinel defect D1.
- **Generalization test**: Yes. Any Quest with persisted data and schema validation.

## Proposal: Restore the time zone after a test that changes it
- **Guild**: Testing/QA, annex `test-techniques.md`
- **Logged by**: Sentinel, `/quest-forge workout-history` (storva)
- **Gap**: Tests that set `process.env.TZ` restore it with `delete process.env.TZ`. On
  Windows, Node then stays on the last zone set, so the zone leaks into later tests.
- **Proposed rule**: Save the zone resolved before the change
  (`process.env.TZ ?? Intl.DateTimeFormat().resolvedOptions().timeZone`) and set it
  back afterwards; never restore by deleting `TZ`.
- **Evidence**: storva `lib/domain/formatHistoryEntry.timeZone.test.ts` (fixed),
  `lib/domain/isSessionExpired.test.ts` (old pattern); a London zone leaked into the
  criterion 31 test on Windows.
- **Generalization test**: Yes. Any Quest whose tests depend on the time zone and run
  on Windows.

## Proposal: Hygiene-only edits to existing tests
- **Guild**: Testing/QA, annex `regression.md`, "existing tests changed"
- **Logged by**: Warden, `/quest-forge workout-history` (storva)
- **Gap**: Any edit to a pre-existing test must cite a Feature Brief line. A fix that
  touches only setup or teardown (for example restoring the time zone correctly) and
  leaves every assertion unchanged has no Brief line to cite, so it can never be made
  inside a feature run.
- **Proposed rule**: Allow setup/teardown-only edits to existing tests in a separate
  `test:` commit with no Brief citation, when Warden confirms that no assertion
  changed.
- **Evidence**: storva `lib/domain/isSessionExpired.test.ts:9-16`; Warden finding 7.
- **Generalization test**: Yes. Any Quest with a test suite.
