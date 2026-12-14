## Proposal: Budget a client library's size per route, not per bundle
- **Guild**: Architecture, performance budgets; Ops/Infra
- **Logged by**: Artificer, `/quest-forge ui-icons-navigation` (storva)
- **Gap**: A library whose base component is marked `"use client"` ships that base
  as client JS even when only server components use it, and Turbopack copies it into
  every route chunk that needs it instead of sharing one chunk. A total-bundle budget
  sized for one copy is then broken by the sum of small per-route copies.
- **Proposed rule**: State a size budget for a new client-side library per route
  chunk (or count one copy per route that uses it), and measure it after `next build`.
- **Evidence**: storva `lucide-react` 1.88: about 1 kB gzip in each of 11 route
  chunks, +11.3 kB total against a 5 kB total budget.
- **Generalization test**: Yes. Any Next.js Quest that adds a client-marked library.
- **Status**: accepted in reduced form — guildhall 0.1.45 (2026-12-14): one copy per
  route chunk, measured after `next build` (Architecture, "Client vs Server
  Components"); no bundler-specific rules.
