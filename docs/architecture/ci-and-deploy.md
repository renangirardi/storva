# Architecture annex: CI, pre-push and deploy

Detail of `docs/architecture.md` section 7, moved here to keep that file within 300 lines.
The accessibility audit before promotion stays in section 7.

- **CI:** `.github/workflows/ci.yml` (the Ops/Infra Guild's steps, in order, commented there)
  and `accessibility.yml` (Lighthouse CI on each Vercel Preview and, by dispatch, on the staged
  production deployment; threshold in `lighthouserc.cjs`; home page only; scores in
  `docs/accessibility.md`). `npm run build` is `next build` then `serwist build` (2.1). No
  `prisma migrate deploy` job (4.2).
- **Size and boundaries:** ESLint limits files to 300 lines and functions to 50 (not in tests);
  older violations are in `eslint-suppressions.json`. `.dependency-cruiser.cjs` forbids circular
  imports, `/lib` importing `/components`, `/app` or `/hooks`, and `/hooks` importing
  `/components` or `/app`; it has no baseline.
- **Pre-commit hook** (`.husky/pre-commit`, `scripts/preCommit.mts`): ESLint and Prettier on the
  staged content; it changes nothing. A partly staged file is read from the index, and the script
  applies `eslint-suppressions.json` to it, which ESLint does not do on stdin.
  Limit: the ESLint and Prettier config, `.prettierignore` and `eslint-suppressions.json` are read
  from the working tree; the hook prints a note, without blocking, when one of those four is not
  staged. A conflict-free merge does not run `pre-commit`, and an amend does not re-check what
  `HEAD` already has.
- **`npm run check:ci`** (`scripts/runCheckCi.mts`): the commands of the `checks` matrix and the
  `build` job, listed in `scripts/ciCommands.mts`; `scripts/findCiDrift.mts` compares that list
  with `ci.yml`. The guildhall version comes from `.guildhall-lock.json`. Not run locally: branch
  name, commit messages, secret scan, Lighthouse.
- **Pre-push hook** (`.husky/pre-push`): branch name (not on `main`), then the full suite.
- **Pull requests** since 2026-12-03 (Ops/Infra, `pipeline-cases.md`); earlier, direct to `main`.
- **Deploy:** Vercel: a preview per PR; each merge to `main` is a staged production deployment,
  promoted by Quartermaster at `/quest-ship` once every check passes (Ops/Infra). Rollback by
  promotion (4.2: newer database). The phone gets a deploy after the service-worker update cycle
  (2.1); `NEXT_ENABLE_ADAPTER=0` (backlog `service-worker-in-next-build`).
- **Runtime logs** are kept for **1 hour** (Vercel Hobby plan; vercel.com/docs/logs/runtime, read
  2026-12-22). In an incident, save them before any diagnosis (Monitoring, "Incident response").
