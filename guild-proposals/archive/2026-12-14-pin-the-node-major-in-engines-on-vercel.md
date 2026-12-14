## Proposal: Pin the Node major in `engines` on Vercel
- **Guild**: Ops/Infra, annex `vercel-preset.md`
- **Logged by**: Quartermaster, `/quest-ship` (storva)
- **Gap**: `"engines": { "node": ">=24" }` overrides the project's Node 24.x setting:
  Vercel built with Node 26 and will move to each new major on its own, while CI pins
  24.
- **Proposed rule**: Pin the major (`"24.x"`) in `engines`, matching CI and the
  Vercel project setting.
- **Evidence**: storva production build log for 4abe9e4 (engines warning, Node 26.x).
- **Generalization test**: Yes. Any Quest deployed on Vercel with an open-ended
  `engines.node`.
- **Status**: accepted — guildhall 0.1.44 (2026-12-14).
