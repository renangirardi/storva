## Proposal: Pull logs at once on short-retention plans
- **Guild**: Monitoring, incident response
- **Logged by**: Quartermaster, `/quest-ship` (storva)
- **Gap**: The Vercel Hobby plan keeps runtime logs for about 30 minutes
  (`--since 1h` is rejected), so a diagnosis started later finds nothing.
- **Proposed rule**: On a plan with short log retention, the incident steps save the
  relevant logs first, before any diagnosis, and the Quest records the retention.
- **Evidence**: storva first `/quest-ship`, 2026-12-04, `vercel logs --since 1h`.
- **Generalization test**: Yes. Any Quest on a hosted plan with short log retention.
- **Status**: accepted — guildhall 0.1.44 (2026-12-14).
