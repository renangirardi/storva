# Process gaps

Real findings an agent concluded were not its scope to act on, or
to propose as a Guild rule, right now. Rules:
`guilds/ai-agents/proposals-and-gaps.md`, "How the two logs are
stored" and "Logging a `process-gaps/` entry". No severity tag yet.

- One file per entry, `YYYY-MM-DD-short-title.md`, at most 80 lines.
- Add its line under "Open entries" in the same step.
- Resolved entries move to `archive/` and leave the index.

Entry format:

    ## Entry: <short title>

    - **Logged by**: <agent, step>
    - **What was observed**: <the finding>
    - **Why it wasn't escalated as a Guild proposal**: <reasoning>
    - **Suggested next step**: <fix now, maintenance Quest, etc.>
    - **Status**: logged, not yet reviewed.

## Open entries

Format: `- [Title](file.md) — <affected area> — <Quest, date>`

- [Border shorthand loses the outline colour](2026-12-14-border-shorthand-with-unavailable-style.md)
  — `styles/controls.ts`, button callers — storva, 2026-12-14
- [No lint or format check before a commit](2026-12-16-no-pre-commit-lint-or-format.md)
  — `.husky`, agent Suite steps — storva, 2026-12-16
- [Test-file existence rule is not enforced by a
  script](2026-12-16-test-file-existence-not-enforced.md)
  — hooks and components test files, CI — storva, 2026-12-16
