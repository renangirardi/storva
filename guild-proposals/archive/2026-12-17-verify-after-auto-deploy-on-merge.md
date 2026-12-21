## Proposal: Ship verifies after the deploy when the host auto-deploys on merge

- **Guild**: Ops/Infra, "What blocks a deploy" and "CI/CD pipeline"; AI/Agents,
  "Orchestration model" (`/quest-ship`)
- **Logged by**: orchestrator, `/quest-ship` (storva), from Quartermaster's report, at the
  developer's request
- **Gap**: `/quest-ship` and Quartermaster assume they run the deploy after verifying the
  blocking checks. With a host that deploys the main branch on every merge (Vercel's Git
  integration here), production already serves the merged code before `/quest-ship` starts.
  Quartermaster can only verify after the fact, and no rule says what that means for a
  failing check or a regression found then (roll back? fix forward?), or that the real
  pre-deploy gate is the PR's CI and Checkpoints.
- **Proposed rule**: When the host auto-deploys on merge, state it in the architecture, treat
  each PR's blocking CI and the feature's Warden Checkpoint as the pre-deploy gate, and have
  `/quest-ship` run as post-deploy verification: Quartermaster confirms the deployed commit,
  re-runs the suite and the main-branch CI, and on a failure recommends rollback or fix
  forward, gated by the developer as today.
- **Evidence**: storva, 2026-12-17: the 10-feature ship found `588b6e9` already in production
  (Vercel auto-deploy) when the scope Checkpoint was presented; the 2026-12-16 ship noted the
  same ("Vercel auto-deployed main").
- **Generalization test**: Yes. Any web-app Quest on a host with deploy-on-merge (Vercel,
  Netlify, Render, Cloudflare Pages) hits it.
- **Status**: accepted — guildhall 0.1.53, agent templates 0.1.24 (2026-12-20). Ops/Infra "A
  host that deploys on merge".
