## Proposal: Run the accessibility audit on production after a ship

- **Guild**: Ops/Infra, "CI/CD pipeline" (step 11); UX/Frontend, accessibility threshold;
  Monitoring, post-deploy checks
- **Logged by**: orchestrator, `/quest-ship` (storva), from Quartermaster's report, at the
  developer's request
- **Gap**: The Lighthouse accessibility job runs only on `deployment_status` events for the
  `Preview` environment (`.github/workflows/accessibility.yml`). Production deployments skip
  it, so a ship's accessibility gate rests on each PR's preview. A ship that bundles several
  PRs is never audited as a whole, and Quartermaster has to report the gate `unverified` with
  no rule saying whether that is acceptable.
- **Proposed rule**: After a production deploy, run the same Lighthouse accessibility audit
  against the production URL (or the deployment URL), as a post-deploy check Quartermaster
  reports. If the project deliberately audits previews only, say so in the Ops/Infra pipeline
  rule, and Quartermaster cites each shipped PR's passing preview audit instead of reporting
  `unverified`.
- **Evidence**: storva, 2026-12-17: the 10-feature ship (`588b6e9`) and the previous
  deploy both show the Accessibility workflow `skipped` on the production deployment.
- **Generalization test**: Yes. Any web-app Quest whose accessibility audit is tied to
  preview deployments hits it on every ship.
- **Status**: accepted — guildhall 0.1.53, agent templates 0.1.24 (2026-12-20). Ops/Infra
  "Accessibility audit after a ship".
