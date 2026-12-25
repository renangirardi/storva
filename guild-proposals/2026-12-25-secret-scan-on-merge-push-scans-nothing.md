## Proposal: A green secret scan must have scanned the shipped commits

**Guild**: Ops/Infra
**Context**: on the push of a merge commit to `main`, `gitleaks-action` runs with
`--no-merges --first-parent <first>^..<last>`. The job logged "0 commits scanned" and
succeeded. `/quest-ship` then had to read each PR's scan log to cover the shipped range.
**Proposed rule**: the scan on `main` covers the commits each merge brings in (or the full
history), and a ship counts the secret scan as green only when the scanned ranges cover
every shipped commit.
**Evidence**: storva, `/quest-ship` 2026-12-25, CI run 51694267637 on 61ad663; the 17 PR
runs since 30f8606 covered every non-merge commit.
**Generalization test**: any Quest that merges PRs with merge commits and uses this action
gets the same empty scan on `main`.
**Status**: open
