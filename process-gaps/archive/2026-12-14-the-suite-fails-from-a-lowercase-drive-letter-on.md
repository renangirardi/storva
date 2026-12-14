## Entry: The suite fails from a lowercase drive letter on Windows
- **Logged by**: Loremaster, `/quest-adopt` upgrade (measured by the skill)
- **What was observed**: Run from `f:\Repos\storva`, all 150 test files fail in
  `vitest.setup.ts` ("vitest is imported directly"). From `F:\Repos\storva`
  they pass.
- **Why it wasn't escalated as a Guild proposal**: an environment problem, seen
  on one machine; its cause was not investigated.
- **Suggested next step**: find the cause, still unknown. `README.md` now documents
  the problem. Git Bash evidence is mixed: from `/f/Repos/storva` the pre-push hook
  failed (all 150 files), while in another session the developer reports a single
  test file passed, where Node saw `F:` (`docs/conformance.md`, row 11).
- **Status**: closed, no guildhall action (2026-12-14): an environment or vitest issue,
  not a Guild rule; `README.md` documents the workaround (run from an uppercase `F:`
  drive).
