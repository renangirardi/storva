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
- **Status**: resolved — already fixed in guildhall 0.1.36: `/quest-adopt` writes the
  Guild diff and the old `docs/architecture.md` to `.git/quest-adopt/` for Loremaster.
  Logged during the upgrade to 0.1.35, before that fix.
