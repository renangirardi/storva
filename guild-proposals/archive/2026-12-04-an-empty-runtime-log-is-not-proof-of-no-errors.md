## Proposal: An empty runtime log is not proof of no errors
- **Guild**: Monitoring, post-deploy checks
- **Logged by**: Quartermaster, `/quest-ship` (storva)
- **Gap**: `vercel logs` returned 0 records for production, even right after a known
  request to a dynamic route, so "no errors" could not be told apart from "no logs".
- **Proposed rule**: An empty runtime-log query counts as "no errors" only if a known
  request made during the check appears in it; otherwise report it as
  `manually verified`, not green.
- **Evidence**: storva first `/quest-ship`, 2026-12-04; `/api/health` (`force-dynamic`)
  called before the query.
- **Generalization test**: Yes. Any Quest that reads platform logs after a deploy.
- **Status**: accepted — guildhall 0.1.44 (2026-12-14).
