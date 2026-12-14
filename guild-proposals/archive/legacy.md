# Guild proposals — archive

Resolved entries moved out of `guild-proposals.md`. Newest first.

## Proposal: The Lighthouse report can contain the bypass secret
- **Guild**: Ops/Infra, annex `pipeline-cases.md`, "Lighthouse on the Preview
  deployment"
- **Logged by**: Warden, `/quest-adopt` upgrade (storva)
- **Gap**: The recipe sends the bypass secret as an extra header and keeps the report
  as an artifact, but the report's settings contain that header. GitHub masks secrets
  in logs, not in artifacts. If `upload-artifact` skips hidden folders by default (not
  verified), `.lighthouseci/` is not kept, and adding `include-hidden-files` would
  publish the secret to whoever can download the artifact.
- **Proposed rule**: Keep the secret out of the report (or remove it before the
  upload), then say how the hidden folder is uploaded.
- **Evidence**: storva `lighthouserc.cjs`, `.github/workflows/accessibility.yml`;
  Lighthouse 13.6.0 `core/runner.js` (`configSettings`). Read, not run:
  `docs/conformance.md`, row 14.
- **Generalization test**: Yes. Any Quest using the recipe with protection on.
- **Resolution**: accepted by guildhall 0.1.40 (Ops/Infra 0.1.12, 2026-12-05): see
  `guilds/ops-infra/pipeline-cases.md`, "Lighthouse on the Preview deployment".

## Proposal: Confirmation line of an ADR moved from an approved document
- **Guild**: Documentation, "ADR format"
- **Logged by**: Warden, `/quest-adopt` upgrade (storva)
- **Gap**: When content already approved in another document moves to an ADR, the rule
  does not say which Checkpoint its "Confirmed by the developer" line names.
- **Proposed rule**: Name the Checkpoint that approved the move, and say where the
  content was first approved.
- **Evidence**: storva ADRs 0006-0010; `docs/conformance.md`, row 26.
- **Generalization test**: Yes. Any Quest that moves content to meet the 300-line limit.
- **Resolution**: accepted by guildhall 0.1.40 (Documentation 0.1.15, 2026-12-05): see
  `guilds/documentation.md`, "ADR format".

## Proposal: A size limit for `docs/architecture.md`
- **Guild**: AI/Agents, "Size limits for agent-read markdown"
- **Logged by**: Loremaster, `/quest-adopt` upgrade (storva)
- **Gap**: The table has no row for `docs/architecture.md`, which agents read.
  storva's has 544 lines, 35 of them over 100 characters.
- **Proposed rule**: Add a row with a limit; confirmed deviations and resolved
  decisions move to ADRs.
- **Evidence**: storva `docs/architecture.md`.
- **Generalization test**: Yes. Every Quest has this file.
- **Resolution**: accepted by guildhall 0.1.35 (2026-12-03): see
  `guilds/architecture/codemap.md`, "Size of `docs/architecture.md`", and
  `guilds/ai-agents/guild-maintenance.md`.

## Proposal: Codemap modules versus the flat default folders
- **Guild**: Architecture, "Codebase map and module granularity" and "Folder
  structure"
- **Logged by**: Loremaster, `/quest-adopt` upgrade (storva)
- **Gap**: "Folder structure" does not say whether `/components` and `/lib`
  are split by feature. A flat layout follows it, but then the map can only
  name layers, so it does not tell an agent which files a feature touches.
- **Proposed rule**: State when a default folder is split by feature, and how
  files shared by features are placed.
- **Evidence**: storva `docs/codemap.md`; `docs/conformance.md`, row 6.
- **Generalization test**: Yes. Any Quest with several features.
- **Resolution**: accepted with adjustments by guildhall 0.1.35 (2026-12-03): see
  `guilds/architecture/codemap.md`, "Features". Not answered: when a folder is split,
  and where shared files go then.

## Proposal: Jobs after a skippable job need a condition
- **Guild**: Ops/Infra, annex `pipeline-cases.md`
- **Logged by**: Artificer, `/quest-adopt` upgrade (storva)
- **Gap**: It says jobs that `need` steps 1-2 must still run, but not that a job with
  no `if` is also skipped when an indirect `needs` was (GitHub's `success()`), so
  Build needs its own condition. Also: "Committing directly to `main`" checks every
  pushed commit, which a merged Dependabot commit fails.
- **Proposed rule**: Every job after a skippable one states a condition. Say whether
  a merged Dependabot pull request's commits are exempt on `main`.
- **Evidence**: storva `.github/workflows/ci.yml` (Build), not yet seen running on
  GitHub; three storva Dependabot commits fail commitlint.
- **Generalization test**: Yes. Any Quest that uses the pipeline.
- **Resolution**: accepted by guildhall 0.1.35 (2026-12-03): see
  `guilds/ops-infra/pipeline-cases.md`, "Jobs after a skippable job" and "Dependabot
  pull requests".

## Proposal: Round the coverage ratchet down
- **Guild**: Ops/Infra, "Regression gates"
- **Logged by**: Artificer, `/quest-adopt` upgrade (storva)
- **Gap**: `autoUpdate: true` writes the exact figure, e.g. 99.12. Coverage may differ
  between a developer's Node and CI's, so an exact threshold may fail CI.
- **Proposed rule**: `autoUpdate` may be a function that rounds down.
- **Evidence**: storva `vitest.config.mts`; a CI difference was not observed.
- **Generalization test**: Yes. Any Quest with the ratchet.
- **Resolution**: accepted by guildhall 0.1.35 (2026-12-03): see
  `guilds/ops-infra.md`, "Regression gates".

## Proposal: Module boundaries and type-only imports
- **Guild**: Code Style, annex `lint-config.md`, "dependency-cruiser"
- **Logged by**: Warden, `/quest-adopt` upgrade (storva)
- **Gap**: Without `tsPreCompilationDeps`, `lint:deps` does not check type-only
  imports, so one that crosses a boundary passes.
- **Proposed rule**: Set `tsPreCompilationDeps: true` in the config, or state that
  type-only imports are exempt.
- **Evidence**: storva: `lint:deps` sees 1260 dependencies; with
  `--ts-pre-compilation-deps`, 1346 (same 322 modules), and no violation found.
- **Generalization test**: Yes. Any TypeScript Quest on that config.
- **Resolution**: accepted by guildhall 0.1.35 (2026-12-03): see
  `guilds/code-style/lint-config.md`.

## Proposal: CI-only secrets in `.env.example`
- **Guild**: Ops/Infra, "Environment variables and secrets in production"
- **Logged by**: Warden, `/quest-adopt` upgrade (storva)
- **Gap**: The rule makes `.env.example` the contract for what must be configured in
  Vercel. It does not say whether CI-only repository secrets belong in it.
- **Proposed rule**: Say whether they are listed there, and how they are told apart
  from the app's variables.
- **Evidence**: storva's `VERCEL_AUTOMATION_BYPASS_SECRET` is a GitHub secret, read by
  `lighthouserc.cjs`; `docs/conformance.md`, row 20.
- **Generalization test**: Yes. Any Quest using the Lighthouse recipe.
- **Resolution**: accepted by guildhall 0.1.35 (2026-12-03): see
  `guilds/ops-infra.md`, "Environment variables and secrets in production".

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
- **Resolution**: accepted with adjustments in guildhall 0.1.31 (2026-12-03): see
  `guilds/architecture.md`.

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
- **Resolution**: accepted in guildhall 0.1.31 (2026-12-03): see
  `guilds/product-ideation/feature-brief-mode.md`.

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
- **Resolution**: accepted with adjustments in guildhall 0.1.31 (2026-12-03): see
  `guilds/code-style.md`.

## Addendum to "Feature Briefs state ownership of surfaces shared with other backlog features"
- **Logged by**: Herald, `/quest-forge exercise-management` (storva)
- **Gap**: The proposal covers shared UI surfaces and stored keys, but not
  validation ranges. Here, `workout-session` (default write-back) and
  `data-export-import` (import) both write `exercises` records that
  `exercise-management` defines. If the ranges live only in the owning
  feature's form, a later writer can store values the form would reject.
- **Proposed rule**: The Feature Brief that owns a record type states its
  value ranges as part of the domain schema (not only the form), and names
  every later backlog feature that writes that record as bound by them.
- **Evidence**: storva `docs/features/exercise-management.md`, Scope items
  1 and 5, Acceptance criterion 14.
- **Generalization test**: Yes. Any Quest where more than one feature
  writes the same kind of record.
- **Resolution**: accepted in guildhall 0.1.31 (2026-12-03): see
  `guilds/product-ideation/feature-brief-mode.md`.

## Proposal: Deletion policy for referenced records is decided in the owning Feature Brief
- **Guild**: Product/Ideation ("Feature Brief format", "Edge cases"),
  possibly Data ("Modeling")
- **Logged by**: Herald, `/quest-forge exercise-management` (storva)
- **Gap**: No Guild says who decides what happens when a user deletes a
  record that other records still reference (block, cascade, or
  soft-delete), or that history-like records should snapshot what they
  display. storva's architecture had to leave it as a `[REVISIT]` item, and
  Herald picked a default by judgment.
- **Proposed rule**: The Feature Brief of the feature that owns a
  deletable record states its deletion policy explicitly, choosing among
  block, cascade (with confirmation) and soft-delete, and lists which
  referencing records block it. Default when nothing argues otherwise:
  block while live records reference it; historical records snapshot what
  they show and never block.
- **Evidence**: storva `docs/features/exercise-management.md`, Scope item 7
  and Open question 1; `docs/architecture.md` section 10.
- **Generalization test**: Yes. Any Quest with a library of items that
  other records reference (products in orders, tags on notes, exercises in
  workouts).
- **Resolution**: accepted in guildhall 0.1.31 (2026-12-03): see
  `guilds/product-ideation/feature-brief-mode.md`.

## Addendum to "Language check: allow English typographic punctuation"
- **Logged by**: Warden, `/quest-forge exercise-management` (storva)
- **Gap**: The proposed U+00C0 to U+017F letter flag fires on deliberate
  accented test data (all 7 hits here were `Café` accent-folding fixtures).
- **Proposed rule**: Accented letters inside string literals in `*.test.*`
  files, and in quoted examples in docs, are allowed once the Reviewer
  confirms they are deliberate.
- **Generalization test**: Yes. Any Quest with search, name normalisation or
  proper nouns.
- **Resolution**: accepted with adjustments in guildhall 0.1.31 (2026-12-03): see
  `guilds/code-style.md`.

## Naming a module of related helpers
- **Logged by**: Warden, `/quest-forge workout-management` (storva)
- **Guild**: Code Style, Naming
- **Gap**: "Match the primary export" doesn't fit files that group helpers on
  one theme (storva `exerciseDeleteBlockers.ts`, `workoutDeleteBlockers.ts`,
  `workoutFormItems.ts`).
- **Proposed rule**: Either one export per file, or allow a named theme file
  whose name says what it holds. Pick one.
- **Generalization test**: Yes.
- **Resolution**: accepted with adjustments in guildhall 0.1.31 (2026-12-03): see
  `guilds/code-style.md`.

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
- **Resolution**: accepted with adjustments in guildhall 0.1.30 (2026-12-03):
  see `guilds/monitoring.md`.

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
- **Resolution**: accepted with adjustments in guildhall 0.1.30 (2026-12-03):
  see `guilds/ops-infra/pipeline-cases.md`.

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
- **Resolution**: accepted with adjustments in guildhall 0.1.30 (2026-12-03):
  see `guilds/ops-infra/pipeline-cases.md`.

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
- **Resolution**: accepted with adjustments in guildhall 0.1.30 (2026-12-03):
  see `guilds/code-style.md`.

## Lighthouse and PR-only gates when a Quest commits directly to main
- **Logged by**: Warden, `/quest-forge exercise-management` (storva)
- **Guild**: Ops/Infra, "What blocks a deploy" / CI step 11
- **Gap**: When a Quest accepts committing directly to `main`, no Preview
  deployment exists, so the Lighthouse gate (and the PR-only branch-name and
  commit-message jobs) never run, and nothing says so.
- **Proposed rule**: In a Quest without PRs, run Lighthouse on Production
  `deployment_status` too, or require a local `lhci autorun` against
  `next start` at the pre-ship Checkpoint. Any blocking item whose job can't
  trigger is marked "manually verified" or "unverified" at the Checkpoint.
- **Evidence**: storva `accessibility.yml`; `docs/accessibility.md` never
  audited across two features.
- **Generalization test**: Yes. Any solo Quest working directly on main.
- **Resolution**: accepted with adjustments in guildhall 0.1.30 (2026-12-03):
  see `guilds/ops-infra/pipeline-cases.md`.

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
- **Resolution**: accepted in guildhall 0.1.29 (2026-12-03): see
  `guilds/testing-qa.md`.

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
- **Resolution**: accepted with adjustments in guildhall 0.1.29 (2026-12-03): see
  `guilds/testing-qa/test-techniques.md`.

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
- **Resolution**: accepted with adjustments in guildhall 0.1.29 (2026-12-03): see
  `guilds/testing-qa.md`.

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
- **Resolution**: accepted with adjustments in guildhall 0.1.29 (2026-12-03): see
  `guilds/testing-qa/test-techniques.md`.

## Shared fake for `next/navigation` in component tests
- **Logged by**: Sentinel, `/quest-forge exercise-management` (storva)
- **Guild**: Testing/QA, Default framework
- **Gap**: Components that call `useRouter` or `useSearchParams` throw
  outside the App Router. The Guild sets up Vitest for web-app Quests but
  says nothing about this, so each test file writes its own hoisted mock.
- **Proposed rule**: Web-app Quests keep one fake module for
  `next/navigation` (a `push` spy, settable search params, and a reset) in
  the shared test-helper folder, loaded with
  `vi.mock("next/navigation", () => import("<helper>"))` and reset in
  `afterEach`.
- **Evidence**: storva `testing/nextNavigation.ts`, used by 4 test files.
  Also further evidence for "Location of shared test helpers and fakes"
  above (`testing/exerciseFixtures.ts`), and for the native `<dialog>` entry
  (`components/ConfirmDialog.test.tsx` uses a `cancel` event and a
  prototype stub for `showModal` in jsdom).
- **Generalization test**: Yes. Any default-stack web-app Quest whose
  components navigate or read the query string.
- **Resolution**: accepted in guildhall 0.1.29 (2026-12-03): see
  `guilds/testing-qa/test-techniques.md`.

## Waiting before asserting that something is absent
- **Logged by**: Sentinel, `/quest-forge workout-management` (storva)
- **Guild**: Testing/QA, "What makes a test good enough"
- **Gap**: The Guild requires deterministic tests but says nothing about
  asserting that something is absent after an async update. A fixed sleep
  followed by "not shown" passes whether or not the update ever ran.
- **Proposed rule**: Wait for a positive signal that the async work finished
  before asserting absence (seed data before mount and wait for the ready
  state, or assert at the hook/function level). Never use a fixed sleep.
- **Evidence**: storva `components/EditWorkoutScreen.test.tsx` ("shows no
  note for an in-progress session of another workout", 50 ms sleep) versus
  `hooks/useWorkoutInProgress.test.ts`.
- **Generalization test**: Yes. Any Quest whose UI renders asynchronous state.
- **Resolution**: accepted in guildhall 0.1.29 (2026-12-03): see
  `guilds/testing-qa/test-techniques.md`.

## Testing controls that use `aria-disabled` to keep focus
- **Logged by**: Sentinel, `/quest-forge workout-management` (storva)
- **Guild**: UX/Frontend, with Testing/QA
- **Gap**: Controls that use `aria-disabled` instead of `disabled` (to keep
  focus) have a two-part contract nothing requires testing.
- **Proposed rule**: For each such control, a test asserts that focus stays
  on it when it becomes unavailable, and that activating it while
  unavailable does nothing.
- **Evidence**: storva `components/WorkoutForm.test.tsx` focus/limit tests.
- **Generalization test**: Probably. Any web-app Quest with steppers,
  reordering or capped lists.
- **Resolution**: already covered by guildhall 0.1.28: see
  `guilds/ux-frontend/interaction-patterns.md`.

## Testing code that reads the clock or the local calendar
- **Logged by**: Sentinel, `/quest-forge workout-session` (storva)
- **Guild**: Testing/QA, "What makes a test good enough" (Deterministic)
- **Gap**: The Guild bans real time but doesn't say how to control it.
  Faking all timers breaks Testing Library, user-event and fake-indexeddb,
  and tests that build instants from UTC strings silently depend on the
  machine's time zone whenever the code reasons in local dates.
- **Proposed rule**: Pure code takes `now` as a parameter. For code that
  reads the clock itself, tests fake only `Date`
  (`vi.useFakeTimers({ toFake: ["Date"] })`) and restore it in `afterEach`.
  Local-calendar logic is tested with instants built from local components
  and with `process.env.TZ` set per test (then restored) for time-zone and
  DST cases.
- **Evidence**: storva `testing/sessionFixtures.ts` (`setDeviceClock`,
  `localTime`), `lib/domain/isSessionExpired.test.ts`.
- **Generalization test**: Yes. Any Quest with "today", expiry, scheduling
  or date display logic.
- **Resolution**: accepted with adjustments in guildhall 0.1.29 (2026-12-03): see
  `guilds/testing-qa/test-techniques.md`.

## Simulating storage failures
- **Logged by**: Sentinel, `/quest-forge workout-session` (storva)
- **Guild**: Testing/QA, mocking boundaries
- **Gap**: The Guild says to mock only true external boundaries, but not
  where that boundary lies for a database wrapper.
- **Proposed rule**: Fail the platform API (for example an `IDBObjectStore`
  method), not the wrapper's method. Assert the stub was called, then read
  the stored data after restoring it.
- **Evidence**: storva `components/UnreadableSessionSections.test.tsx`
  (criteria 24b and 24d).
- **Generalization test**: Yes. Any Quest with a storage wrapper.
- **Resolution**: accepted in guildhall 0.1.29 (2026-12-03): see
  `guilds/testing-qa/test-techniques.md`.

## Known defects and held resources in tests
- **Logged by**: Sentinel, `/quest-forge workout-session` (storva)
- **Guild**: Testing/QA
- **Gap**: No rule for a defect found by QA and not yet fixed, or for tests
  that hold a shared resource.
- **Proposed rule**: Commit the defect as `it.fails` with a "known defect"
  comment, after confirming it fails on the intended assertion. Release any
  held lock or transaction in `afterEach`.
- **Evidence**: storva `lib/db/createSessionEditor.test.ts` and
  `testing/rawIndexedDb.ts`.
- **Generalization test**: Yes. Any Quest with concurrent storage or async
  queues.
- **Resolution**: accepted with adjustments in guildhall 0.1.29 (2026-12-03): see
  `guilds/testing-qa/regression.md`.

## Addendum to "Known defects and held resources in tests"
- **Logged by**: Warden, `/quest-forge workout-session` (storva)
- **Guild**: Testing/QA
- **Proposed rule**: An `it.fails` test is committed only after the developer
  explicitly accepts the defect, recorded outside the test. It asserts one
  thing after a setup check, and no fixed timeout is its success condition.
- **Evidence**: storva D1-D3 in `lib/db/createSessionEditor.test.ts` and
  `components/SessionScreen.saving.test.tsx`.
- **Generalization test**: Yes. Any Quest with known, unfixed defects.
- **Resolution**: accepted with adjustments in guildhall 0.1.29 (2026-12-03): see
  `guilds/testing-qa/regression.md`.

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
- **Resolution**: accepted in guildhall 0.1.28 (2026-12-03): see
  `guilds/ux-frontend/default-tokens.md`.

## Proposal: Numeric inputs accept the device's decimal separator
- **Guild**: UX/Frontend (forms), cross-reference Security
  ("input validation")
- **Logged by**: Herald, `/quest-forge exercise-management` (storva)
- **Gap**: The Code Style Guild requires English UI text, but a phone's
  numeric keyboard follows the device locale and may type `,` as the
  decimal separator. No Guild says whether an English-UI app must accept
  it, so the input-validation rule would reject correct values typed on a
  comma-locale phone.
- **Proposed rule**: Decimal inputs accept both `.` and `,` as the decimal
  separator (exactly one), use `inputMode="decimal"`, and display values
  with the UI language's separator.
- **Evidence**: storva `docs/features/exercise-management.md`, Scope item
  5, Acceptance criterion 8, Edge cases ("Decimal comma").
- **Generalization test**: Yes. Any web-app Quest with decimal input used
  on phones outside English-decimal locales.
- **Resolution**: accepted with adjustments in guildhall 0.1.28 (2026-12-03): see
  `guilds/ux-frontend/interaction-patterns.md`.

## Default `danger` token is unreadable as text on the default background
- **Logged by**: Artificer, `/quest-forge exercise-management` (storva)
- **Guild**: UX/Frontend, design tokens / accessibility baseline
- **Gap**: The default `danger` (`#991b1b`) on `background` (`#18181b`) is
  about 2.1:1, under the 4.5:1 text floor, so a validation or error message
  cannot simply be coloured `danger`. The Guild flags the `border` pair but
  not this one.
- **Proposed rule**: Record the `danger`/`background` pair as a known gap
  next to the `border` one, and either add a `dangerText` role that clears
  4.5:1 on `background` and `surface`, or state that error text sits on a
  `danger` surface with `text` (about 7.6:1).
- **Evidence**: storva `styles/controls.ts` (`alertBoxStyle`) puts
  validation and delete messages on a `danger` surface for this reason.
- **Generalization test**: Yes. Any Quest using the default palette that
  shows an error message.
- **Resolution**: accepted with adjustments in guildhall 0.1.28 (2026-12-03): see
  `guilds/ux-frontend/default-tokens.md`.

## Shared control styles derived from the tokens
- **Logged by**: Artificer, `/quest-forge exercise-management` (storva)
- **Guild**: UX/Frontend, design tokens
- **Gap**: The Guild makes `tokens.ts` the single source of values but says
  nothing about composite styles (a primary button, an input, a nav link).
  Without a shared place, every component re-assembles the same token
  combinations, and they drift (storva's first feature already had three
  hand-built button styles).
- **Proposed rule**: Allow one `styles/controls.ts` (or equivalent) that
  exports composite styles built only from `tokens.ts` values. The
  hardcoded-literal scan covers it like `/components`.
- **Evidence**: storva `styles/controls.ts`, used by every
  exercise-management component.
- **Generalization test**: Yes. Any web-app Quest with more than a couple
  of forms or buttons and no styling library.
- **Resolution**: accepted with adjustments in guildhall 0.1.28 (2026-12-03): see
  `guilds/ux-frontend.md`.

## Native `<dialog>` as the default modal pattern
- **Logged by**: Artificer, `/quest-forge exercise-management` (storva)
- **Guild**: UX/Frontend, accessibility baseline
- **Gap**: The Guild requires a spot check for any new modal but gives no
  default implementation, so each Quest picks a focus-trap approach (or a
  library) by judgment.
- **Proposed rule**: Modals use the native `<dialog>` with `showModal()`,
  which makes the rest of the page inert (focus trap) and fires `cancel` on
  Escape. Initial focus goes to the safe action for destructive dialogs,
  and focus returns to the opener on close. Note for tests: jsdom has no
  `showModal()`, so components need a small fallback or tests need a stub.
- **Evidence**: storva `components/ConfirmDialog.tsx`.
- **Generalization test**: Yes. Any web-app Quest with a confirmation or
  modal dialog.
- **Resolution**: accepted in guildhall 0.1.28 (2026-12-03): see
  `guilds/ux-frontend/interaction-patterns.md`.

## Proposal: Default accessible pattern for reordering a list on touch devices
- **Guild**: UX/Frontend (accessibility baseline, forms)
- **Logged by**: Herald, `/quest-forge workout-management` (storva)
- **Gap**: No Guild says how a user reorders items in a list. Drag and drop
  is the common default, but it needs a library or custom touch handling and
  a separate keyboard/screen-reader fallback, so each Quest decides by
  judgment.
- **Proposed rule**: Reordering defaults to per-row `Move up` / `Move down`
  native buttons (accessible names include the item, touch-target sized,
  disabled at the ends). Focus stays on the moved item's button, and a
  polite live region announces the new position. Drag and drop is an
  optional enhancement, never the only way.
- **Evidence**: storva `docs/features/workout-management.md`, Scope item 4,
  Acceptance criterion 7, Open question 4.
- **Generalization test**: Yes. Any Quest with a user-ordered list
  (playlists, steps, priorities, exercises in a workout).
- **Resolution**: accepted with adjustments in guildhall 0.1.28 (2026-12-03): see
  `guilds/ux-frontend/interaction-patterns.md`.

## Addendum to "Default accessible pattern for reordering a list on touch devices": controls that become unavailable while focused
- **Logged by**: Artificer, `/quest-forge workout-management` (storva)
- **Guild**: UX/Frontend, accessibility baseline
- **Gap**: The proposal says the move buttons are "disabled at the ends",
  and focus "stays on the moved item's button". With the native `disabled`
  attribute those two conflict: the tap that takes a row to the top
  disables the focused `Move up`, and the browser drops focus to `<body>`.
  The same happens to a `−` / `+` stepper reaching its bound, a picker row
  that becomes `Added`, and an `Add` button that hits a limit while a
  dialog returns focus to it.
- **Proposed rule**: A control that can become unavailable as a result of
  its own activation (or while focus is returning to it) uses
  `aria-disabled="true"` plus a guard in its handler and a muted style,
  not `disabled`. It stays focusable and is announced as unavailable.
  Native `disabled` stays the default for everything else (for example a
  `Save` button while a write runs).
- **Evidence**: storva `components/WorkoutItemRow.tsx`,
  `components/SetsStepper.tsx`, `components/ExercisePicker.tsx`,
  `components/WorkoutForm.tsx` (`Add exercise`), `styles/controls.ts`
  (`unavailableButtonStyle`).
- **Generalization test**: Yes. Any Quest with reorder buttons, steppers,
  multi-select pickers or capped lists.
- **Resolution**: accepted with adjustments in guildhall 0.1.28 (2026-12-03): see
  `guilds/ux-frontend/interaction-patterns.md`.

## Focusable unavailable control pattern (`aria-disabled`)
- **Logged by**: Warden, `/quest-forge workout-management` (storva)
- **Guild**: UX/Frontend, accessibility baseline
- **Gap**: The baseline says nothing on `disabled` vs `aria-disabled`.
- **Proposed rule**: A control that can become unavailable while focused
  (steppers, reorder buttons, multi-add pickers) uses `aria-disabled` with a
  no-op handler, a shared "unavailable" style, `aria-describedby` when the
  reason isn't obvious, and a test for both the no-op and focus retention.
  Everything else keeps native `disabled`.
- **Evidence**: storva `workout-management`, used in 4 places.
- **Generalization test**: Yes. Any Quest with steppers or reorderable lists.
- **Resolution**: accepted with adjustments in guildhall 0.1.28 (2026-12-03): see
  `guilds/ux-frontend/interaction-patterns.md`.

## Context-extended accessible names keep the visible label together
- **Logged by**: Warden, `/quest-forge workout-management` (storva)
- **Guild**: UX/Frontend, accessibility baseline (WCAG 2.5.3 Label in Name)
- **Proposed rule**: When hidden text adds context to a button's name, put it
  after the visible label (`Move up, Bench press`), never in the middle.
  Feature Briefs give names in that form.
- **Evidence**: storva `components/WorkoutItemRow.tsx` (`Move Bench press up`
  vs visible `Move up`).
- **Generalization test**: Yes. Any list with per-row actions.
- **Resolution**: accepted in guildhall 0.1.28 (2026-12-03): see
  `guilds/ux-frontend/interaction-patterns.md`.

## Proposal: Validation for auto-saved (no Save button) forms
- **Guild**: Security ("input validation"), with UX/Frontend (forms)
- **Logged by**: Herald, `/quest-forge workout-session` (storva)
- **Gap**: The input-validation rule assumes a form that is submitted:
  invalid input is rejected with a visible message instead of being saved.
  It says nothing about forms that write every change as it is made, where
  there is no submit to reject. Without a rule, an auto-saving screen either
  stores invalid intermediate values (an empty field mid-typing) or silently
  drops edits.
- **Proposed rule**: On auto-saved forms, each field is validated on change
  with the same schema a submit would use. An invalid value is shown with its
  inline message but never persisted, so the stored record always holds the
  last valid value (which is what a reload shows). Any "commit" action
  (finish, publish, close) is refused while a field is invalid, and focus
  moves to the first invalid field.
- **Evidence**: storva `docs/features/workout-session.md`, Scope item 7,
  Acceptance criteria 6 and 11, Open question 6.
- **Generalization test**: Yes. Any Quest with an auto-saving editor (an
  in-progress session, a draft, a settings screen without a Save button).
- **Resolution**: accepted with adjustments in guildhall 0.1.28 (2026-12-03): see
  `guilds/ux-frontend/interaction-patterns.md`.

## Addendum to "Context-extended accessible names keep the visible label together"
- **Logged by**: Warden, `/quest-forge workout-management` re-review (storva)
- **Evidence**: A visually hidden span (`position: absolute`) is treated as a
  block-level child in accessible-name computation, which inserts a word
  boundary. Hidden text that starts with punctuation then yields names like
  `Move up , A`. Hidden text starting with a space is unaffected.
- **Proposed rule**: Hidden context text never starts with punctuation; use
  `aria-label` (starting with the visible text) when the context needs a
  separator such as a comma.
- **Resolution**: accepted in guildhall 0.1.28 (2026-12-03): see
  `guilds/ux-frontend/interaction-patterns.md`.

## Addendum to the auto-saved-forms proposal: failed saves and record changes
- **Logged by**: Warden, `/quest-forge workout-session` (storva)
- **Guild**: UX/Frontend; Testing/QA
- **Proposed rule**: A draft whose save failed survives blur and blocks
  commit actions. Screen state is keyed by record id. The Feature Brief
  states a policy for transiently valid values while typing. A write-failure
  test also exercises blur and the commit action, not just the alert.
- **Evidence**: storva `components/SessionScreen.tsx`: after a failed save,
  blur dropped the typed value and Finish stored the old one; the tests
  checked only the alert.
- **Generalization test**: Yes. Any auto-saving screen.
- **Resolution**: accepted with adjustments in guildhall 0.1.28 (2026-12-03): see
  `guilds/ux-frontend/interaction-patterns.md`.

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
- **Resolution**: accepted in guildhall 0.1.27 (2026-12-03): see
  `guilds/data/client-side-persistence.md`.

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
- **Resolution**: accepted in guildhall 0.1.27 (2026-12-03), adjusted: see
  `guilds/architecture/offline-pwa.md`.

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
- **Resolution**: accepted in guildhall 0.1.27 (2026-12-03), adjusted: see
  `guilds/architecture/offline-pwa.md`.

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
- **Resolution**: accepted in guildhall 0.1.27 (2026-12-03), adjusted: see
  `guilds/architecture/offline-pwa.md`.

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
- **Resolution**: accepted in guildhall 0.1.27 (2026-12-03): see
  `guilds/data/client-side-persistence.md`.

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
- **Resolution**: accepted in guildhall 0.1.27 (2026-12-03): see
  `guilds/data/client-side-persistence.md`.

## Addendum to "Offline-capable web-app (PWA) structure on the default stack": what "hard reload" means in the offline check
- **Logged by**: Artificer, `/quest-forge exercise-management` (storva)
- **Gap**: The airplane-mode verification step says "hard reload". A
  force reload (Shift+Reload, or CDP `Page.reload` with `ignoreCache:
  true`) bypasses the service worker by design (Service Worker spec), so it
  fails offline on every route, including ones that work.
- **Proposed rule**: The offline check uses a normal reload (what a phone's
  reload control does) and states that a force reload is expected to fail
  offline.
- **Evidence**: storva exercise-management offline check: a normal reload
  of every route passed. A force reload of the pre-existing `/settings`
  failed the same way as the new routes.
- **Generalization test**: Yes. Any PWA Quest with an offline acceptance
  criterion.
- **Resolution**: accepted in guildhall 0.1.27 (2026-12-03), adjusted: see
  `guilds/architecture/offline-pwa.md`.

## Third addendum to "On-device persistence standard for offline / no-backend web-apps"
- **Logged by**: Warden, `/quest-forge exercise-management` (storva)
- **Gap**: The database guard handles `versionchange` but not Dexie's
  `close` event (a browser-initiated close, e.g. site data cleared), so live
  queries wait silently and screens stay on "Loading...".
- **Proposed rule**: The guard also subscribes to `db.on("close")` and moves
  to a blocked or failed state with a log line.
- **Generalization test**: Yes. Any offline Dexie Quest.
- **Resolution**: accepted in guildhall 0.1.27 (2026-12-03): see
  `guilds/data/client-side-persistence.md`.

## Fourth addendum to "On-device persistence standard for offline / no-backend web-apps"
- **Logged by**: Herald, `/quest-forge workout-session` (storva)
- **Gap**: The proposal validates data on write and import, but does not say
  what to do when a stored record fails its schema on read. Throwing makes
  one bad record block a whole screen with no way out.
- **Proposed rule**: Distinguish a failed read from a record that fails its
  schema. Never delete or repair such a record automatically. Show it
  explicitly, offer a confirmed user-initiated discard by stored key, do not
  let it hide valid records, and log it once per app run without its values.
- **Evidence**: storva `docs/features/workout-session.md`, scope item 9a.
- **Generalization test**: Yes. Any app that keeps user data on the device.
- **Resolution**: accepted in guildhall 0.1.27 (2026-12-03): see
  `guilds/data/client-side-persistence.md`.

## Second addendum to "Offline-capable web-app (PWA) structure on the default stack"
- **Logged by**: Artificer, `/quest-forge workout-session` (storva)
- **Evidence**: An offline check that only emulated offline on the page left
  the server reachable by the service worker's own fetches, so it passed
  without proving offline use. With the server stopped, a failed
  `/manifest.webmanifest` request appeared.
- **Proposed rule**: An offline check stops the server; page-level network
  emulation alone does not count.
- **Generalization test**: Yes. Any Quest with a service worker.
- **Resolution**: accepted in guildhall 0.1.27 (2026-12-03), adjusted: see
  `guilds/architecture/offline-pwa.md`.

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
- **Resolution**: accepted in guildhall 0.1.26 (2026-12-02).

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
- **Resolution**: accepted in guildhall 0.1.26 (2026-12-02).

## Proposal: Amending an approved Quest Brief from a Feature Brief Checkpoint
- **Guild**: Product/Ideation ("Out of scope", real gap: amending a Quest
  Brief after its Checkpoint approval), possibly Documentation (ADRs)
- **Logged by**: Herald, `/quest-forge workout-session` (storva)
- **Gap**: The Guild names this as an open gap to log "once a real Quest
  hits it". storva hit it. At the `workout-session` Herald Checkpoint the
  developer changed a vision-level rule (how defaults are written back) that
  the approved Quest Brief states in Scope and in acceptance criterion 2,
  step 6.
- **Proposed rule**: A Quest Brief may be amended in place when the
  developer decides the change at a human Checkpoint of a `/quest-forge`
  run. The amended text carries an inline note naming that Checkpoint and
  quoting the replaced wording. The resolved "Open questions" entry says
  so. The backlog entry is updated in the same change. No ADR is needed
  unless the change is architectural.
- **Evidence**: storva `docs/quest-brief.md` (Scope, "Learn from the last
  session"; criterion 2, step 6; Open questions), and
  `docs/features/workout-session.md`, Open questions 1 and 2.
- **Generalization test**: Yes. Any Quest where forging a feature
  refines a rule the Quest Brief stated up front.
- **Resolution**: accepted in guildhall 0.1.26 (2026-12-02).
