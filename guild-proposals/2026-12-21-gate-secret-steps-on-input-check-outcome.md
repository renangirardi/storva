## Proposal: Steps holding a secret are gated on the input check's outcome, not its position

**Guild**: Security (input validation at a trust boundary) and Ops/Infra, annex
`pipeline-cases.md` (workflows that take inputs and hold a secret)

**Context**: `/quest-forge lighthouse-on-staged-deployment` (storva) added a `workflow_dispatch`
job whose first step validates the `url` and `commit` inputs before any step with
`VERCEL_AUTOMATION_BYPASS_SECRET` in its env. A later redaction step had `if: always()`, so
when the input check failed it still started with the secret in its env, succeeded, and let
the summary and upload steps run on rejected inputs. Step order alone did not enforce
"validate before any step that holds the secret"; the tests pinned `always()` and missed it.

**Proposed rule**: In a GitHub Actions job (or any runner with "run even on failure"
conditions) that validates untrusted inputs before using a secret:
1. the validation step has an `id`;
2. every later step that holds a secret, or acts on the inputs, and carries an explicit `if`
   (`always()`, `failure()`, `!cancelled()`) also requires
   `steps.<id>.outcome == 'success'`;
3. a test or check asserts this generically, so a future secret-holding step with an
   explicit `if` and no gate fails it.

Warden's checklist: "a secret-holding step after a validation step is gated on that step's
outcome, not only placed after it".

**Evidence**: storva, `/quest-forge lighthouse-on-staged-deployment`, 2026-12-21
(`.github/workflows/accessibility.yml`, job `lighthouse-staged`; Warden pass 1, finding 1;
`accessibility-workflow.test.ts`, gating test).

**Generalization test**: any Quest whose CI takes dispatch inputs, PR data or other untrusted
values and holds a secret faces the same `always()` semantics; nothing here depends on
storva, Lighthouse or Vercel.

**Status**: open
