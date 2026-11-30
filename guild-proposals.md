# Guild proposals

Log improvement proposals discovered while building this Quest.
See the master spec, section 6, for the entry format and review flow.

<!-- Note: docs/spec.md (master spec, section 6) is not present in this
Quest's repository, so the entries below use a best-effort format
(Guild / Gap / Proposed rule / Evidence / Generalization test). Reformat
if section 6 prescribes a different shape. -->

## Proposal: On-device persistence standard for offline / no-backend web-apps
- **Guild**: Data (possibly also Architecture, "Persistence decisions")
- **Logged by**: Loremaster, `/quest-embark` (storva)
- **Gap**: The Data Guild only defines server-side persistence (Vercel
  Postgres + Prisma, CI migrations, PITR backup, DB healthcheck). A
  web-app whose data must live only on the device (offline-first PWA, no
  backend) has no Guild default. Every rule has to be re-mapped by
  judgment: storage engine, migration discipline, the rollback analogue
  (older code meeting a newer client DB, `VersionError`), the timestamp
  convention, and backup through user export.
- **Proposed rule**: Add a "Client-side persistence" section:
  - IndexedDB via a versioned wrapper (e.g. Dexie) as the default when
    the Quest Brief rules out a backend.
  - Forward-only, append-only version history, with an upgrade test per
    version.
  - Handle "DB newer than code" without writing.
  - `navigator.storage.persist()` requested at startup, with a visible
    fallback warning if it is refused.
  - Versioned JSON export/import envelope as the backup mechanism.
  - Clarify that the snake_case column convention applies only where an
    ORM mapping layer exists.
- **Evidence**: storva `docs/architecture.md`, sections 4 and 9 (D1-D3).
- **Generalization test**: Yes. Any offline-first or privacy-first
  personal web-app would face the same mapping.

## Proposal: Offline-capable web-app (PWA) structure on the default stack
- **Guild**: Architecture (with Ops/Infra for headers/caching)
- **Logged by**: Loremaster, `/quest-embark` (storva)
- **Gap**: No Guild covers service-worker tooling, precaching App Router
  routes (HTML + RSC payloads) for offline navigation, the update
  strategy, `sw.js` cache headers, or the constraint that offline routes
  cannot use dynamic segments for client-generated IDs. All of these were
  Quest-level judgment calls.
- **Proposed rule**: An "Offline / PWA" subsection:
  - Serwist (or the then-current equivalent) as the default
    service-worker tool.
  - Static routes only, with IDs passed in query strings.
  - Precache every route and exclude `/api/*`.
  - No automatic `skipWaiting`; show a user-visible update prompt.
  - `Cache-Control: no-cache` on the service worker.
  - An airplane-mode manual verification step until the Testing/QA
    Guild's e2e gap closes.
- **Evidence**: storva `docs/architecture.md`, sections 2.1 and 10.
- **Generalization test**: Yes. Any installable/offline web-app Quest on
  Next.js hits the same constraints.

## Proposal: Exception path for the Monitoring Guild's analytics scaffold default
- **Guild**: Monitoring
- **Logged by**: Loremaster, `/quest-embark` (storva)
- **Gap**: "Metrics" makes installing `@vercel/analytics` and
  `@vercel/speed-insights` a scaffold-time default with no stated
  exception. That conflicts with any Quest whose Brief forbids runtime
  telemetry or network requests while offline. Here it had to be flagged
  as a deviation (storva D4).
- **Proposed rule**: State explicitly that the analytics/Speed Insights
  scaffold step is skipped when the Quest Brief forbids runtime
  telemetry or requires zero network traffic while offline, recorded as
  a stated-reason deviation. `/api/health` plus the uptime monitor
  remains the minimum.
- **Evidence**: storva `docs/architecture.md`, section 8 (D4).
- **Generalization test**: Yes. Applies to every offline-first or
  privacy-constrained web-app Quest.

## Proposal: Where React hooks live in the web-app folder structure
- **Guild**: Architecture ("Folder structure (web-app)")
- **Logged by**: Loremaster, `/quest-embark` (storva)
- **Gap**: `/lib` forbids React imports, and the one-component-per-file
  rule makes `/components` a poor home for hooks. The Guild layout has no
  place for custom hooks, so storva added a top-level `/hooks` by
  judgment.
- **Proposed rule**: Add `/hooks` to the default web-app layout: thin
  React hooks that bridge `/lib` to UI, holding no business rules
  (business rules stay in `/lib`). Note that `/lib` sub-folders for
  browser-API adapters (e.g. `/lib/platform`) are acceptable as
  "data-access wrappers" and are tested at the external boundary.
- **Evidence**: storva `docs/architecture.md`, section 3.
- **Generalization test**: Yes. Any web-app Quest with stateful
  client-side logic will write custom hooks.

## Proposal: Exempt Dependabot branches from the branch-name check, and set its commit prefix
- **Guild**: Code Style ("Branch naming", "Commits"), with Ops/Infra ("CI/CD pipeline") and Security ("Dependencies")
- **Logged by**: Artificer, `/quest-embark` scaffold (storva)
- **Gap**: The Security Guild enables Dependabot at scaffold and says its
  PRs go through the same pipeline "no special-casing". But Dependabot's
  branches are always `dependabot/<ecosystem>/<dep>-<version>` (only the
  separator is configurable), so they can never match
  `^(feat|fix|chore|test|docs|refactor)\/[a-z0-9-]+$`, and its default
  commit subject ("Bump x from a to b") fails Conventional Commits.
- **Proposed rule**: The CI branch-name check exempts `dependabot/*`
  branches, and the scaffolded `dependabot.yml` sets
  `commit-message.prefix: chore` so its commits pass commitlint.
- **Evidence**: storva `.github/workflows/ci.yml` (branch-name job),
  `.github/dependabot.yml`.
- **Generalization test**: Yes. Every Quest that follows both the Security
  and Code Style Guilds hits this on the first Dependabot PR.

## Proposal: Drop `vite-tsconfig-paths` from the Testing/QA default
- **Guild**: Testing/QA ("Default framework")
- **Logged by**: Artificer, `/quest-embark` scaffold (storva)
- **Gap**: The Guild requires the `vite-tsconfig-paths` plugin. With
  Vitest 5 / Vite 8, Vite resolves tsconfig `paths` natively
  (`resolve.tsconfigPaths: true`) and prints a warning on every run
  recommending removal of the plugin. The Guild's intent (never hand-copy
  `paths`) still holds; only the mechanism is dated.
- **Proposed rule**: Require that Vitest resolves the `@/*` alias from
  `tsconfig.json` (native `resolve.tsconfigPaths` where available, the
  plugin otherwise), instead of naming the plugin.
- **Evidence**: storva `vitest.config.mts`; warning printed by every
  `vitest run`.
- **Generalization test**: Yes. Every web-app Quest scaffolded on current
  Vitest hits the same warning.

## Proposal: Matcher type setup for `vitest-axe` on current Vitest
- **Guild**: Testing/QA ("Default framework"), UX/Frontend ("Accessibility baseline")
- **Logged by**: Artificer, `/quest-embark` scaffold (storva)
- **Gap**: `vitest-axe` 0.1.0 (the only stable release) augments the
  pre-1.0 `Vi` namespace, so `toHaveNoViolations` does not type-check on
  current Vitest, and its `extend-expect` entry is not enough. The scaffold
  had to call `expect.extend` itself and re-declare `Matchers<R, T>` in
  `vitest.setup.ts`. jsdom also cannot run axe's colour-contrast rule.
- **Proposed rule**: The scaffolded `vitest.setup.ts` for web-app Quests
  extends `expect` with `vitest-axe/matchers` and augments `vitest`'s
  `Matchers` interface; the Guild states that contrast is covered by token
  pairs and Lighthouse, not by jsdom axe runs.
- **Evidence**: storva `vitest.setup.ts`, `app/page.test.tsx`.
- **Generalization test**: Yes. Every web-app Quest using the Guild's axe
  assertions on current Vitest.

## Proposal: How Lighthouse CI gets the Preview URL, and protected previews
- **Guild**: Ops/Infra ("CI/CD pipeline", step 11)
- **Logged by**: Artificer, `/quest-embark` scaffold (storva)
- **Gap**: Step 11 says Lighthouse runs against the PR's Preview URL after
  the deployment completes, but not how CI learns that URL or authenticates
  to it. The common "wait for Vercel preview" action still runs on Node 20,
  which GitHub removed from hosted runners in September 2026, and Vercel
  Deployment Protection (often on by default) returns 401 to Lighthouse.
- **Proposed rule**: Run step 11 as a workflow triggered by
  `deployment_status` (state `success`, environment `Preview`), using
  `deployment_status.environment_url`; send
  `x-vercel-protection-bypass` from a `VERCEL_AUTOMATION_BYPASS_SECRET`
  repository secret when protection is on; keep reports as a workflow
  artifact (`upload.target: filesystem`) rather than public storage.
- **Evidence**: storva `.github/workflows/accessibility.yml`,
  `lighthouserc.cjs`.
- **Generalization test**: Yes. Every web-app Quest on Vercel.

## Proposal: Standard `.prettierignore` for Guild-managed and approved prose files
- **Guild**: Code Style ("Tooling")
- **Logged by**: Artificer, `/quest-embark` scaffold (storva)
- **Gap**: `prettier --check .` (Ops/Infra step 5) also checks `guilds/`,
  `.claude/`, the guildhall JSON state files and Checkpoint-approved
  Markdown (`docs/quest-brief.md`, `docs/architecture.md`,
  `guild-proposals.md`), and fails on them. Fixing it with `--write` would
  edit Guild files and approved documents.
- **Proposed rule**: The scaffold ships a `.prettierignore` covering
  `guilds/`, `.claude/`, `.guildhall-lock.json`, `.quest-progress.json`
  and `*.md`; the format check is about code.
- **Evidence**: storva `.prettierignore`.
- **Generalization test**: Yes. Every Quest installed by guildhall.

## Addendum to "Offline-capable web-app (PWA) structure on the default stack"
- **Logged by**: Artificer, `/quest-embark` scaffold (storva)
- **Evidence from scaffold**: Serwist 9.6's configurator mode
  (`@serwist/next/config` + `serwist build` after `next build`) works with
  the default Turbopack build (no `--webpack` needed) and precaches every
  prerendered route's HTML. Three settings were needed beyond the defaults:
  `precacheOptions.ignoreURLParametersMatching` so query-string routes
  match precached HTML (keeping `_rsc` un-ignored), a `NetworkOnly` rule
  for `/api/*` ahead of `defaultCache` (whose default caches `/api` GETs),
  and `reloadOnOnline={false}` on `SerwistProvider` (its default reloads
  the page on reconnect). A headless-Chrome probe with the server killed
  confirmed client-side and hard navigation across static routes, including
  a query-string route, work offline.
