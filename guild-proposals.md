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

## Proposal: Product/Ideation Guild still says a Feature Brief has no Checkpoint
- **Guild**: Product/Ideation ("Purpose", "Herald's authority"), cross-guild
  sync with AI/Agents ("Per-agent Checkpoints")
- **Logged by**: Herald, `/quest-forge pwa-offline-shell` (storva)
- **Gap**: The Product/Ideation Guild says "A Feature Brief has no
  Checkpoint of its own". But the AI/Agents Guild's "Per-agent
  Checkpoints" and the `/quest-forge` skill now pause for a human
  Checkpoint right after Herald. The Guild's "ask before drafting when
  ambiguous" rule for Feature Brief Mode was written for a flow with no
  human review before implementation. Herald therefore has no rule for
  the common case where the architecture left several small product
  calls open (tagged `[REVISIT: <feature>]`). Is that "ambiguous, ask
  first", or "draft with defaults for the Checkpoint"?
- **Proposed rule**:
  - Fix the stale sentence.
  - In Feature Brief Mode, when each open product call has a small,
    bounded set of alternatives, Herald drafts with an explicit proposed
    default and lists each one under "Open questions / assumptions" for
    its own Checkpoint.
  - "Ask before drafting" stays reserved for features where two
    fundamentally different Briefs could be written.
- **Evidence**: storva `docs/features/pwa-offline-shell.md`, Open
  questions 1-8. The caller explicitly asked for this approach, because
  the Guild text gave no answer.
- **Generalization test**: Yes. Every Quest forging a feature with
  `[REVISIT]` items in its architecture hits the same question.

## Proposal: Feature Briefs state ownership of surfaces shared with other backlog features
- **Guild**: Product/Ideation ("Feature Brief format", "Explicit 'out of
  scope' in either brief")
- **Logged by**: Herald, `/quest-forge pwa-offline-shell` (storva)
- **Gap**: The Feature Brief format scopes a Brief to one feature, but
  says nothing about pieces that two backlog features both touch. Here,
  the persistence warning, the export reminder and the Settings screen
  are touched by both `pwa-offline-shell` and `data-export-import`. If
  the first Brief does not say who owns what, the second feature's
  Herald and Artificer have to guess, or they duplicate work.
- **Proposed rule**: When a feature touches a UI surface or a piece of
  data that another backlog entry also touches, its "Out of scope" section
  names that entry by slug and states which part each one owns. Scope
  states any data contract the later feature will rely on (for example a
  stored key and its shape).
- **Evidence**: storva `docs/features/pwa-offline-shell.md`, Out of scope
  (the `data-export-import` boundary) and Scope item 6 (the
  `storagePersistence` meta contract).
- **Generalization test**: Yes. Any Quest whose backlog has two features
  sharing a screen or a stored value.

## Addendum to "Offline-capable web-app (PWA) structure on the default stack"
- **Logged by**: Artificer, `/quest-forge pwa-offline-shell` (storva)
- **Evidence from implementation**: The scaffold's offline probe passed,
  but its client-side navigations were really silent hard reloads. Serwist's
  configurator mode precaches prerendered HTML only, not the RSC payloads the
  App Router fetches on client-side navigation. Offline, those fetches failed,
  Next.js logged `Failed to fetch RSC payload ... Falling back to browser
  navigation.`, and the precached HTML then served a full page load. The fix
  (storva `app/sw.ts`, ADR 0003) is to precache each page's full RSC payload at
  install (`<route>?_rsc=` with `RSC: 1`) in a per-build cache, answer RSC
  navigation requests from it cache-first, send prefetch requests to the
  network, and return `204` when the network fails. It also adds a precached
  not-found fallback for unknown paths. An offline check should assert "no
  console errors and no failed requests", not only "the page renders".
- **Generalization test**: Yes. Every offline-capable Next.js App Router
  Quest hits this.

## Addendum to "On-device persistence standard for offline / no-backend web-apps"
- **Logged by**: Artificer, `/quest-forge pwa-offline-shell` (storva)
- **Evidence from implementation**: The proposal's "handle DB newer than
  code" point cannot rely on Dexie's `VersionError`. Dexie 4 catches it,
  reopens the database at its installed version, and may bump the version to
  patch in missing schema parts. The rule should require an explicit
  installed-version check (`indexedDB.databases()` before open, and
  `backendDB().version` after open) and closing with
  `close({ disableAutoOpen: true })`. See storva
  `lib/db/openStorvaDatabase.ts` and ADR 0004.
- **Generalization test**: Yes, for every Quest that adopts the proposed
  client-side persistence default.

## Location of shared test helpers and fakes
- **Logged by**: Sentinel, `/quest-forge pwa-offline-shell` (storva)
- **Guild**: Testing/QA, "File organization"
- **Gap**: The Guild bans a `/tests` mirror tree but says nothing about
  reusable fakes. Placing them under `/lib` counts against `/lib` coverage
  and trips the "every `/lib` file has a `.test.ts`" rule.
- **Proposed rule**: Shared helpers and fakes live in one root `testing/`
  folder, excluded from coverage, never containing tests themselves.
- **Evidence**: storva `testing/` (fake service worker, raw IndexedDB helper,
  app shell context wrapper).
- **Generalization test**: Yes. Any Quest with fakes shared by several suites.

## Browser side effects injected as dependencies
- **Logged by**: Sentinel, `/quest-forge pwa-offline-shell` (storva)
- **Guild**: Testing/QA, "Test types by layer"; possibly Architecture
- **Gap**: jsdom cannot stub `location.reload` and has no
  `navigator.serviceWorker` or `navigator.storage`.
- **Proposed rule**: Platform adapters take browser effects (reload, clock,
  browser API objects) as parameters, so tests use fakes and the untestable
  top-level wiring stays a few lines.
- **Evidence**: `createServiceWorkerUpdater(container, { reload })` was fully
  testable; the hook's direct `new Date()` and `AppShell`'s `reloadPage` were not.
- **Generalization test**: Yes. Every web-app Quest using browser APIs.

## Second addendum to "On-device persistence standard for offline / no-backend web-apps"
- **Logged by**: Sentinel, `/quest-forge pwa-offline-shell` (storva)
- **Evidence from tests**: The rule should require closing with
  `disableAutoOpen` on every non-open return path, including the check
  before opening (otherwise the Dexie instance auto-reopens on the next query
  and writes into the newer database). It should also state that the
  after-open check cannot prevent Dexie's schema-patch write when
  `indexedDB.databases()` is unavailable.
- **Generalization test**: Yes, for every Quest that adopts the proposed
  client-side persistence default.

## Language check: allow English typographic punctuation
- **Logged by**: Warden, `/quest-forge pwa-offline-shell` (storva)
- **Guild**: Code Style, "Language" rule enforcement
- **Gap**: "Flag non-ASCII characters" also flags common English typography
  (em dash, arrows, ellipsis, curly quotes), so the scan is noisy in any
  Quest with polished UI copy or docs.
- **Proposed rule**: Limit the mechanical flag to Latin letters with
  diacritics (U+00C0 to U+017F) plus the stopword list; typographic
  punctuation is allowed.
- **Evidence**: storva `pwa-offline-shell`: all 5 non-ASCII hits were false
  positives.
- **Generalization test**: Yes. Any Quest with English prose.

## ADR status before and after the Checkpoint that confirms it
- **Logged by**: Warden, `/quest-forge pwa-offline-shell` (storva)
- **Guild**: Documentation, ADR format
- **Gap**: The Guild doesn't say which status an agent-authored ADR carries
  before its Checkpoint confirms it. storva ADRs 0003 and 0004 ended up with
  "Accepted" plus an "Awaiting the developer's review" line.
- **Proposed rule**: An ADR written mid-feature starts as `Proposed`. The
  orchestrator, at the Checkpoint that approves it, flips it to `Accepted` and
  replaces the awaiting line with "Confirmed by the developer at ...".
- **Generalization test**: Yes. Any Quest whose agents write ADRs mid-feature.

## Default high-contrast border role in the design tokens
- **Logged by**: Artificer, `/quest-forge pwa-offline-shell` (storva)
- **Guild**: UX/Frontend, design tokens / accessibility baseline
- **Gap**: The Guild only says to "adjust locally" when the default `border`
  token falls short of 3:1. On the default palette `border` fails 3:1 against
  both `surface` and `background`, so any card, input or floating surface hits
  this.
- **Proposed rule**: The default token set includes a `borderStrong` role
  that clears 3:1 against both `surface` and `background`.
- **Evidence**: storva `components/UpdateBanner.tsx` borrowed `textMuted` as
  its edge colour (5.81:1 / 6.91:1) because no such role exists.
- **Generalization test**: Yes. Any Quest using the default palette.
