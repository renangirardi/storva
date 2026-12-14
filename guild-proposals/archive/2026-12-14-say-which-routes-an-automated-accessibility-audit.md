## Proposal: Say which routes an automated accessibility audit covers
- **Guild**: UX/Frontend, accessibility documentation
- **Logged by**: Scribe, `/quest-ship` (storva)
- **Gap**: The score history rule does not ask which URLs were scored. Lighthouse CI
  audits only the home page, so a score of 100 can read as the whole app passing.
- **Proposed rule**: Every recorded score names the routes it covers, and the
  accessibility doc lists the routes not audited yet.
- **Evidence**: storva `docs/accessibility.md`, `lighthouserc.cjs` (one URL).
- **Generalization test**: Yes. Any multi-route `web-app` with an automated audit.
- **Status**: accepted — guildhall 0.1.45 (2026-12-14).
