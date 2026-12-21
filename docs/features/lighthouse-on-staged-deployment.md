# Feature Brief: lighthouse-on-staged-deployment

> Status: approved (Herald Checkpoint, 2026-12-21; all open-question defaults accepted).

Written by Herald (Feature Brief Mode) during `/quest-forge lighthouse-on-staged-deployment`.
Backlog entry: `docs/feature-backlog.md`, **lighthouse-on-staged-deployment**. This is a CI/ops
feature: it changes no screen, route, stored data or `/lib` module.

## Title
Lighthouse accessibility audit of the staged production deployment, run at `/quest-ship`
before promotion, so a ship is audited as a whole and a failing score blocks it.

## Context
The Quest Brief's app-level accessibility bar (WCAG AA, Lighthouse Accessibility >= 90) is
today checked only on each PR's Vercel Preview. A ship of several PRs reaches production
without one audit of the build that is actually promoted (Ops/Infra Guild,
`pipeline-cases.md`, "Accessibility audit before promotion"; Quartermaster's Task step 2).

**What exists today:**
- `.github/workflows/accessibility.yml` runs on `deployment_status` and its only job has
  `if: state == 'success' && environment == 'Preview'`. It runs
  `npx --yes @lhci/cli@0.16.1 autorun --collect.url="$PREVIEW_URL"` with
  `VERCEL_AUTOMATION_BYPASS_SECRET` in its env, redacts that secret from `lighthouse-report/`
  (failing if any copy remains) and uploads the clean folder as the `lighthouse-report`
  artifact.
- `lighthouserc.cjs`: one run, Accessibility category only, `minScore: 0.9` as an `error`
  assertion, the `x-vercel-protection-bypass` header when the secret is set, filesystem upload
  to `lighthouse-report`. Only the given URL (in practice `/`) is audited.
- `docs/architecture.md` section 7 ("Deploy") says each merge to `main` is a staged production
  deployment that Quartermaster promotes at `/quest-ship`. `docs/accessibility.md` ("How it is
  checked") describes Preview audits only.
- `.quest-progress.json` `deploys[]`: at the 2026-12-17 ship the Lighthouse audit was
  "Unverified ... (skipped on deployment_status)"; at the 2026-12-18 ship "Lighthouse ...
  skipped on push" and "Unverified: ... Lighthouse accessibility". Both ships were production
  deployments made by Vercel on merge, before the staged setup.
- No test file reads any workflow or `lighthouserc.cjs`; these are checked by inspection and by
  observed workflow runs.

**Modules this likely touches:** `.github/workflows/accessibility.yml`, the header comment of
`.github/workflows/ci.yml` (it says step 11 audits Previews only), `docs/architecture.md`
section 7, `docs/accessibility.md`. `lighthouserc.cjs` stays unchanged. No `app/`,
`components/`, `hooks/` or `lib/` file changes, so no `docs/codemap.md` entry.

## Scope
1. **A manual trigger for a given deployment.** `accessibility.yml` gains a
   `workflow_dispatch` trigger with two required string inputs: `url` (the staged deployment's
   own URL) and `commit` (the commit that deployment was built from). A dispatched run audits
   `url` with the same command, `lighthouserc.cjs`, bypass header, redaction and artifact steps
   as the Preview job, in a job that has no `if` that could skip it.
2. **Only this project's deployment URLs.** Before any step that has the bypass secret in its
   env, the dispatched job checks both inputs and fails, with an `::error::` naming the
   rejected input, unless:
   - `url` is `https://storva-<x>-renan-7e40.vercel.app` or the same with a trailing `/`,
     where `<x>` is one or more lowercase letters or digits (the form of every deployment URL
     recorded in `deploys[]` and `docs/accessibility.md`); and
   - `commit` is 7 to 40 lowercase hexadecimal characters.
   The production alias `storva-jet.vercel.app` does not match, so a run can never audit what
   is already live and pass it off as the staged build. Inputs reach shell steps only through
   `env:`, never by `${{ }}` interpolation inside `run:`.
3. **A run Quartermaster can find and cite.** A dispatched run's name (`run-name`) is
   `Accessibility: staged <commit> <url>`. The job writes to the job summary the audited URL,
   the commit and the Accessibility score read from the report. A score below 90 fails the
   job through the existing `lighthouserc.cjs` assertion, so the run is red.
4. **Preview audits unchanged.** The `deployment_status` trigger and the Preview job's
   condition, command and steps behave as today. A `deployment_status` event for any other
   environment (for example `Production`) still skips the job; such a skipped run is not an
   audit.
5. **The `/quest-ship` procedure, written down.** `docs/architecture.md` section 7 states the
   Quest's procedure, which Quartermaster's existing Task step 2 follows:
   - find the staged deployment of the shipped commit (`vercel ls --environment production`);
   - dispatch `gh workflow run accessibility.yml --ref main -f url=<its URL>
     -f commit=<sha>`, wait for the run, and cite its run ID and score in the ship report;
   - promote only if that run concluded `success`. `failure` blocks promotion. A run that
     can't be started or doesn't finish (no `gh` login, cancelled, timed out) makes the audit
     `unverified`, and Quartermaster stops for the developer's decision, as for any check.
   A host that deploys on merge (Ops/Infra Guild, "A host that deploys on merge") uses the same
   dispatch against the production deployment's own URL, after the fact.
6. **Docs.** `docs/accessibility.md` "How it is checked" describes both triggers and says that
   a `Production` `deployment_status` run shown as skipped is not an audit. The comments at
   the top of `accessibility.yml` and `ci.yml` name both triggers.
7. **First-ship findings.** At the first `/quest-ship` after this feature merges,
   Quartermaster records in `docs/accessibility.md` the two facts the Ops/Infra Guild asks for
   (`vercel-preset.md`, "Staged production deployments", item 5), with the evidence for each:
   whether the staged URL is behind Deployment Protection, and whether Vercel sent a
   `deployment_status` event for the staged deployment, with which `environment` value.

## Out of scope
- Auditing routes other than `/` (`docs/accessibility.md`, "Not yet audited"), more than one
  Lighthouse run per audit, or categories other than Accessibility.
- Changing the threshold (owned by the UX/Frontend Guild, in `lighthouserc.cjs`).
- Running the audit automatically on every merge (a `Production` `deployment_status` filter):
  an alternative in Open question 1, not built here.
- Editing `.claude/agents/quartermaster.md`, `.claude/skills/` or `guilds/`: Guildhall-managed
  files. Quartermaster's Task step 2 already requires this audit; this feature supplies the
  means and the Quest's written procedure.
- Making the audit a GitHub required status check, or adding branch protection.
- Auditing a deployment chosen for a rollback promotion: rollback follows the Ops/Infra
  Guild's Rollback rule, unchanged.
- Changing Vercel project settings (Deployment Protection, Auto-assign Custom Production
  Domains) or repository secrets: the developer's actions, not Artificer's.
- Writing `.quest-progress.json` `deploys[]` (the orchestrator's job) or the score history
  rows of past ships.

## Acceptance criteria
Criteria 1-5 are checked by reading the changed files and, where a run is named, by that
workflow run's log, summary and conclusion. Criterion 6 is checked at the first `/quest-ship`
after the merge.

1. **Dispatched audit.** `accessibility.yml` has a `workflow_dispatch` trigger with required
   inputs `url` and `commit`. Dispatched on `main` with the URL of a Ready staged (or
   production) deployment such as `https://storva-k4v5c91ez-renan-7e40.vercel.app` and its
   commit, the run audits that URL, uploads a `lighthouse-report` artifact containing no copy
   of the bypass secret, and its job is never reported as `skipped`. *(inspection + run)*
2. **Input check.** Each of these makes the dispatched job fail before Lighthouse runs and
   before any step with `VERCEL_AUTOMATION_BYPASS_SECRET` in its env starts, with an
   `::error::` naming the input: `url` = `https://storva-jet.vercel.app`,
   `http://storva-abc123-renan-7e40.vercel.app`, `https://example.com`,
   `https://storva-abc123-renan-7e40.vercel.app.evil.com`,
   `https://storva-abc123-renan-7e40.vercel.app/history`, or an empty value; `commit` =
   `588b6e`, `588B6E9`, `xyz1234`, or an empty value. Both `url` forms in scope item 2 (with and
   without a trailing `/`) are accepted. No `run:` block contains `${{ inputs.` or
   `${{ github.event.inputs.`. *(inspection + one run with a rejected `url`)*
3. **Result and blocking.** A dispatched run is named `Accessibility: staged <commit> <url>`
   with the inputs given. Its job summary lists the URL, the commit and the Accessibility score
   as a whole number from 0 to 100. A score of 89 or less makes the run conclude `failure`; 90
   or more, `success`. `lighthouserc.cjs` is unchanged. *(inspection + run)*
4. **Preview path unchanged.** The `deployment_status` trigger and the Preview job's `if`,
   command, redaction and upload steps are as before (diff limited to comments, the job name,
   or moving shared steps without changing what they run). The next PR's Preview still gets
   an Accessibility run that executes the audit (not skipped). *(inspection + the next PR)*
5. **Procedure and docs.** `docs/architecture.md` section 7 contains the procedure of scope
   item 5: the dispatch command, "promote only on `success`", `failure` blocks promotion, and
   a run that can't start or finish is `unverified`. `docs/accessibility.md` "How it is
   checked" names both triggers and says a skipped `Production` `deployment_status` run is not
   an audit. The header comments of `accessibility.yml` and `ci.yml` no longer say Lighthouse
   audits Previews only. `guildhall check .` passes. *(inspection)*
6. **First ship.** At the first `/quest-ship` after merge: Quartermaster's report cites the
   dispatched run (ID, URL, commit, score) for the shipped commit, and promotes only if it
   concluded `success`. `docs/accessibility.md` gains a score-history row for that staged
   deployment and a dated note stating, with evidence, (a) whether the staged URL answered
   `401`/`403` without the bypass header, and (b) whether an Accessibility workflow run was
   triggered by `deployment_status` for that deployment and with which `environment`, or that
   none was. *(first ship)*

## Edge cases
- **The workflow change only exists after merge.** GitHub offers `workflow_dispatch` once the
  trigger is on the default branch, so on this feature's PR only the Preview path runs. The
  first dispatched run can be tried right after merge against the merge commit's staged
  deployment: that is not a production change.
- **Deployment Protection on, secret missing or wrong.** Lighthouse gets `401`/`403`, the run
  fails, promotion is blocked. Quartermaster reports Protection as the likely cause instead of
  an accessibility regression.
- **Protection off and secret set.** The header is still sent and ignored; the redaction still
  runs. Protection off and secret unset: the audit runs without the header.
- **Staged deployment not Ready, or Error.** Quartermaster does not dispatch; it is not a
  promotable deployment.
- **Several merges since the last ship.** Only the staged deployment of the commit being
  shipped (the newest on `main`) is audited; older staged deployments are never promoted.
- **Transient failure** (network, Chrome crash, Vercel cold start). The run is red. A
  re-dispatch against the same URL is allowed and is not a production change; the ship report
  cites every run.
- **A `Production` `deployment_status` event still arrives** (as on 2026-12-17). It appears
  as a skipped Accessibility run; it is neither a pass nor a failure.
- **Score exactly 90:** passes. **89:** fails (criterion 3).
- **No `gh` login, or the token lacks permission to dispatch workflows.** The audit is
  `unverified`; Quartermaster stops, and its "Next step" tells the developer to start it from
  Actions > Accessibility > Run workflow with the URL and commit.
- **Auto-assign Custom Production Domains still on.** Merges go live immediately; the same
  dispatch then audits the production deployment's own URL after the fact, and a red result
  is an incident, not a blocked promotion (Ops/Infra Guild, "A host that deploys on merge").
- **Shared data:** nothing is stored, so there is no ownership, value range or deletion policy.

## Open questions / assumptions
Feature size was checked before writing (annex, "Feature size: one Artificer pass"): 6
criteria, one workflow file changed, no new `/lib` module, screen, route or command, and no
part that ships alone (the dispatch is useless without the written procedure, and the
procedure has nothing to run without the dispatch). So there is no split. Each item below is a
proposed default for the Checkpoint to confirm or override.

1. **How the audit is started.** *Recommended:* a `workflow_dispatch` run that Quartermaster
   starts at `/quest-ship` against the staged URL. It does not depend on whether Vercel sends
   `deployment_status` for staged deployments (Open question 3), it runs right before
   promotion, and the bypass secret stays in GitHub. Alternatives: (a) widen the existing
   `deployment_status` filter to `Production`, so each merge is audited automatically, which
   works only if Vercel sends that event for staged deployments, and leaves Quartermaster to
   find the run instead of starting it; (b) Quartermaster runs `lhci autorun` locally, which
   needs the bypass secret on the developer's machine and leaves an unredacted
   `.lighthouseci/` there.
2. **Deployment Protection on the staged URL.** *Unknown from the repo.* Assumption: the
   existing `VERCEL_AUTOMATION_BYPASS_SECRET` repository secret (Protection Bypass for
   Automation) is project-wide and therefore also covers staged production deployments, so no
   new secret is needed. Verified at the first ship (criterion 6a).
3. **Does Vercel send `deployment_status` for a staged production deployment?** *Unknown from
   the repo.* Evidence so far: at the 2026-12-17 ship, the Accessibility workflow was
   "skipped on deployment_status" for a production deployment that Vercel auto-assigned, so an
   event with a non-`Preview` environment arrived then. Whether a staged (not auto-assigned)
   deployment emits one, and with which `environment` value, has not been observed. The
   recommended default does not rely on it; it is recorded at the first ship (criterion 6b).
4. **Is the staged setup actually on?** `docs/architecture.md` says each merge is a staged
   production deployment, but the latest `deploys[]` note (2026-12-18) says "Vercel
   auto-deployed main to production". Whether the developer has since disabled Auto-assign
   Custom Production Domains can't be seen from the repo. *Assumption:* it is, or will be,
   before the next ship; if not, the edge case "Auto-assign ... still on" applies.
5. **`gh` in the ship session.** *Assumption:* the developer's local session has the GitHub
   CLI logged in with permission to dispatch workflows on this repository. If not, the audit
   is `unverified` and the developer starts it from the Actions tab.
6. **URL allowlist.** *Recommended:* only `https://storva-<x>-renan-7e40.vercel.app`, taken
   from the deployment URLs recorded so far, so the bypass header is never sent to another
   host and the production alias can't stand in for the staged build. Alternative: any
   `https://*.vercel.app` host, which survives a team-slug change but would send the header to
   other projects' deployments.
7. **Proving the gate goes red** (`pipeline-cases.md`: "it must be red on a score below
   threshold"). *Recommended:* rely on the unchanged `lighthouserc.cjs` assertion that already
   gates Previews, and prove the new path goes red with one dispatched run with a rejected
   `url` (criterion 2). Alternative: dispatch once with `--ref` on a throwaway branch whose
   `lighthouserc.cjs` sets `minScore: 1.01`, to see a real red audit, then delete the branch.
8. **Run name and summary.** *Recommended:* the commit and URL in the run name, and the score
   in the job summary, so Quartermaster can list runs and cite one without downloading the
   artifact. Alternative: summary only.
9. **Quartermaster's instructions stay as they are.** *Assumption:* its existing Task step 2
   plus the procedure in `docs/architecture.md` is enough; `.claude/agents/quartermaster.md`
   is Guildhall-managed and is not edited here.
