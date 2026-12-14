## Proposal: Unit-test every design-token contrast pair
- **Guild**: UX/Frontend, annex `default-tokens.md`; Testing/QA
- **Logged by**: Sentinel, `/quest-forge ui-palette-refresh` (storva)
- **Gap**: axe under jsdom cannot compute colour contrast, so the contrast a Quest's
  tokens commit to is checked only by hand or by Lighthouse on a Preview.
- **Proposed rule**: Every token contrast pair a Quest commits to is a named row in a
  unit test on the token module, using one shared WCAG helper. Accent-like pairs are
  derived from the token keys, so a new token is checked automatically.
- **Evidence**: storva `styles/tokens.test.ts`, `testing/colors.ts`.
- **Generalization test**: Yes. Any UI Quest with custom design tokens.
- **Status**: accepted — guildhall 0.1.45 (2026-12-14).
