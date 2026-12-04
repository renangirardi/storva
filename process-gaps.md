# Process gaps

Log a real finding an agent concluded was not its scope to act on
or escalate as a guild-proposals.md entry right now. See
guilds/ai-agents.md, "Logging a `process-gaps.md` entry," for when
to use this file instead of (or alongside) guild-proposals.md.

No severity tag (e.g. incident vs. note) yet — left open until the
mechanism has seen real use.

Entry format:

    ## Entry: <short title>
    - **Logged by**: <agent, step>
    - **What was observed**: <the finding>
    - **Why it wasn't escalated as a Guild proposal**: <the agent's
      reasoning for not logging this as a rule proposal>
    - **Suggested next step**: <what the agent recommends, if it has
      an opinion — fix now, spin off a maintenance Quest, escalate as
      a formal incident, etc.>
    - **Status**: logged, not yet reviewed.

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
- **Status**: logged, not yet reviewed.

## Entry: Loremaster cannot read the Guild diff in an upgrade
- **Logged by**: Loremaster, `/quest-adopt` upgrade to Guilds 0.1.35
- **What was observed**: Its template gives it no shell, so it could not run
  `git show` on the Guild update. It used the changelogs and the current Guild text,
  and could not compare the old and new `docs/architecture.md`: its first pass
  dropped reasons and caveats.
- **Why it wasn't escalated as a Guild proposal**: it concerns the agent template's
  tools, not a Guild rule.
- **Suggested next step**: the skill gives Loremaster the Guild diff and the old text
  as files, or its template gets a read-only shell.
- **Status**: logged, not yet reviewed.
