## Proposal: `--silent` does not mute jsdom's virtual console
- **Guild**: Testing/QA, annex `regression.md`, "Running the suite"
- **Logged by**: Warden, `/quest-adopt` upgrade (storva)
- **Gap**: The rule asks agents to run the suite with `--reporter=dot --silent` to keep
  output short, but jsdom's "Not implemented" messages (canvas `getContext`, from axe's
  color-contrast check) still print: 75 of 89 lines in storva.
- **Proposed rule**: Say that jsdom virtual-console messages need a stub in the test
  setup (for example `HTMLCanvasElement.prototype.getContext`), checked against the
  accessibility results.
- **Evidence**: storva `vitest.setup.ts`; `docs/conformance.md`, row 32.
- **Generalization test**: Yes. Any Quest running `vitest-axe` on jsdom.
- **Status**: accepted — guildhall 0.1.45 (2026-12-14).
