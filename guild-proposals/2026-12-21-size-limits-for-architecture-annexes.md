## Proposal: Size and width limits cover `docs/architecture.md` annexes

**Guild**: Architecture (when `docs/architecture.md` may move text to an annex) and Code
Style / Documentation (file size and line width, enforced by `guildhall check`)

**Context**: `/quest-forge lighthouse-on-staged-deployment` (storva) had to add a procedure to
`docs/architecture.md`, already at its 300-line limit. The first attempt condensed sections
6-9 and dropped facts (Warden pass 1, finding 3); the fix moved the section 7 CI, pre-push,
pull request and deploy bullets to `docs/architecture/ci-and-deploy.md`. `guildhall check`
has rules for `docs/integration-contract/*.md` but none for `docs/architecture/*.md`, so the
annex escaped both the line-count and the 100-character checks (one line was 140 characters)
and was not counted in "84 files checked". No Guild says when such an annex is allowed or how
a document shortened to meet its limit keeps its facts.

**Proposed rule**:
1. `guildhall check` applies an annex limit (e.g. 200 lines, 100 characters per line, as for
   Guild annexes) to `docs/architecture/*.md`.
2. Architecture Guild: when `docs/architecture.md` reaches its limit, move a whole coherent
   section's detail to `docs/architecture/<topic>.md`, linked from the section it came from;
   never condense or drop facts to fit. Facts move word for word.

**Evidence**: storva, `/quest-forge lighthouse-on-staged-deployment`, 2026-12-21 (Warden
pass 1 finding 3, pass 2 new finding 1; `docs/architecture/ci-and-deploy.md`).

**Generalization test**: every Quest's `docs/architecture.md` grows with its features and
hits the same 300-line limit; without the rule, any of them can lose facts or escape the
checks the same way. Nothing depends on storva.

**Status**: open
