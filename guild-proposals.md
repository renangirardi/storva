# Guild proposals

Log improvement proposals discovered while building this Quest.
See the master spec, section 6, for the entry format and review flow.

<!-- Note: docs/spec.md (master spec, section 6) is not present in this
Quest's repository, so the entries below use a best-effort format
(Guild / Gap / Proposed rule / Evidence / Generalization test). Reformat
if section 6 prescribes a different shape. -->

Resolved entries: `guild-proposals-archive.md`.

## Proposal: Examples in acceptance criteria must be storable data
- **Guild**: Product/Ideation, "Feature Brief format — Feature Brief Mode's output"
- **Logged by**: Sentinel, `/quest-forge workout-history` (storva)
- **Gap**: A criterion's concrete example used timestamps with UTC offsets, which the
  stored schema refuses (it accepts `Z` only), so the criterion's own record could
  never pass. No rule asks Herald to check examples against the stored data shape.
- **Proposed rule**: Every concrete example in an acceptance criterion is data the
  stored schema accepts; data the schema refuses belongs in an edge case that says so.
- **Evidence**: storva `docs/features/workout-history.md` criterion 27 (before the
  fix), `lib/domain/workoutSession.ts` (`z.iso.datetime()`); Sentinel defect D1.
- **Generalization test**: Yes. Any Quest with persisted data and schema validation.

## Proposal: Restore the time zone after a test that changes it
- **Guild**: Testing/QA, annex `test-techniques.md`
- **Logged by**: Sentinel, `/quest-forge workout-history` (storva)
- **Gap**: Tests that set `process.env.TZ` restore it with `delete process.env.TZ`. On
  Windows, Node then stays on the last zone set, so the zone leaks into later tests.
- **Proposed rule**: Save the zone resolved before the change
  (`process.env.TZ ?? Intl.DateTimeFormat().resolvedOptions().timeZone`) and set it
  back afterwards; never restore by deleting `TZ`.
- **Evidence**: storva `lib/domain/formatHistoryEntry.timeZone.test.ts` (fixed),
  `lib/domain/isSessionExpired.test.ts` (old pattern); a London zone leaked into the
  criterion 31 test on Windows.
- **Generalization test**: Yes. Any Quest whose tests depend on the time zone and run
  on Windows.

## Proposal: Hygiene-only edits to existing tests
- **Guild**: Testing/QA, annex `regression.md`, "existing tests changed"
- **Logged by**: Warden, `/quest-forge workout-history` (storva)
- **Gap**: Any edit to a pre-existing test must cite a Feature Brief line. A fix that
  touches only setup or teardown (for example restoring the time zone correctly) and
  leaves every assertion unchanged has no Brief line to cite, so it can never be made
  inside a feature run.
- **Proposed rule**: Allow setup/teardown-only edits to existing tests in a separate
  `test:` commit with no Brief citation, when Warden confirms that no assertion
  changed.
- **Evidence**: storva `lib/domain/isSessionExpired.test.ts:9-16`; Warden finding 7.
  Second case (`/quest-forge ui-palette-refresh`, Warden F3): moving a local test
  helper into a shared `testing/` module, with no assertion changed, is the same
  kind of edit, and the rule should cover it too.
- **Generalization test**: Yes. Any Quest with a test suite.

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

## Proposal: Pull logs at once on short-retention plans
- **Guild**: Monitoring, incident response
- **Logged by**: Quartermaster, `/quest-ship` (storva)
- **Gap**: The Vercel Hobby plan keeps runtime logs for about 30 minutes
  (`--since 1h` is rejected), so a diagnosis started later finds nothing.
- **Proposed rule**: On a plan with short log retention, the incident steps save the
  relevant logs first, before any diagnosis, and the Quest records the retention.
- **Evidence**: storva first `/quest-ship`, 2026-12-04, `vercel logs --since 1h`.
- **Generalization test**: Yes. Any Quest on a hosted plan with short log retention.

## Proposal: Pin the Node major in `engines` on Vercel
- **Guild**: Ops/Infra, annex `vercel-preset.md`
- **Logged by**: Quartermaster, `/quest-ship` (storva)
- **Gap**: `"engines": { "node": ">=24" }` overrides the project's Node 24.x setting:
  Vercel built with Node 26 and will move to each new major on its own, while CI pins
  24.
- **Proposed rule**: Pin the major (`"24.x"`) in `engines`, matching CI and the
  Vercel project setting.
- **Evidence**: storva production build log for 4abe9e4 (engines warning, Node 26.x).
- **Generalization test**: Yes. Any Quest deployed on Vercel with an open-ended
  `engines.node`.

## Proposal: A README section for what the app does now
- **Guild**: Documentation, README rules
- **Logged by**: Scribe, `/quest-ship` (storva)
- **Gap**: The README allows only a one-line description, so a Quest that ships
  repeatedly has no place to say what the app does as of the latest deploy.
- **Proposed rule**: Allow a short "What it does" list under the title, updated by
  Scribe at each `/quest-ship` for the features that shipped.
- **Evidence**: storva `README.md`, first `/quest-ship`, 2026-12-04.
- **Generalization test**: Yes. Any Quest that ships more than once.

## Proposal: Say which routes an automated accessibility audit covers
- **Guild**: UX/Frontend, accessibility documentation
- **Logged by**: Scribe, `/quest-ship` (storva)
- **Gap**: The score history rule does not ask which URLs were scored. Lighthouse CI
  audits only the home page, so a score of 100 can read as the whole app passing.
- **Proposed rule**: Every recorded score names the routes it covers, and the
  accessibility doc lists the routes not audited yet.
- **Evidence**: storva `docs/accessibility.md`, `lighthouserc.cjs` (one URL).
- **Generalization test**: Yes. Any multi-route `web-app` with an automated audit.

## Proposal: Re-check a backlog entry's size when work is deferred into it
- **Guild**: Product/Ideation, "Feature size: one Artificer pass"
- **Logged by**: Herald, `/quest-forge malformed-record-handling` (storva)
- **Gap**: Deferrals from Herald Checkpoints and upgrades are appended to an
  existing `planned` entry, but nothing re-checks the entry's size. It is only
  found to be too big when it is forged.
- **Proposed rule**: When a Checkpoint or upgrade defers work into an existing
  `planned` backlog entry, Herald re-checks that entry against "Feature size: one
  Artificer pass" and proposes the split then.
- **Evidence**: storva `docs/feature-backlog.md`, `malformed-record-handling` grew
  from three deferrals (`workout-session`, the 2026-12-03 upgrade,
  `workout-history`) and needed a four-way split at forge time, 2026-12-04.
- **Generalization test**: Yes. Any Quest that defers work into planned entries.

## Proposal: `--silent` does not mute jsdom's virtual console
- **Guild**: Testing/QA, annex `regression.md`, "Running the suite"
- **Logged by**: Warden, `/quest-adopt` upgrade (storva)
- **Gap**: The rule asks agents to run the suite with `--reporter=dot --silent` to keep
  output short, but jsdom's "Not implemented" messages (canvas `getContext`, from axe's
  color-contrast check) still print: 75 of 89 lines in storva.
- **Proposed rule**: Say that jsdom virtual-console messages need a stub in the test
  setup (for example `HTMLCanvasElement.prototype.getContext`), checked against the
  accessibility results.
- **Evidence**: storva `vitest.setup.ts`; `docs/conformance.md`, row 32.
- **Generalization test**: Yes. Any Quest running `vitest-axe` on jsdom.

## Proposal: Recording a `/quest-forge` paused before Herald's Checkpoint
- **Guild**: AI/Agents, `quest-progress-schema.md` and `/quest-forge`
- **Logged by**: Warden, `/quest-adopt` upgrade (storva)
- **Gap**: Nothing says how to record a forge paused before Herald's Checkpoint, for
  example so an upgrade can run: the backlog status, the `features[]` entry and the
  baseline. storva removed the entry and kept the draft Brief with a status line.
- **Proposed rule**: Define a paused state (or say to remove the entry), and say that
  resuming records the baseline again before Herald.
- **Evidence**: storva `docs/features/unreadable-exercise-at-finish.md`;
  `docs/conformance.md`, row 34.
- **Generalization test**: Yes. Any Quest whose upgrade interrupts a forge.

## Proposal: Unit-test every design-token contrast pair
- **Guild**: UX/Frontend, annex `default-tokens.md`; Testing/QA
- **Logged by**: Sentinel, `/quest-forge ui-palette-refresh` (storva)
- **Gap**: axe under jsdom cannot compute colour contrast, so the contrast a Quest's
  tokens commit to is checked only by hand or by Lighthouse on a Preview.
- **Proposed rule**: Every token contrast pair a Quest commits to is a named row in a
  unit test on the token module, using one shared WCAG helper. Accent-like pairs are
  derived from the token keys, so a new token is checked automatically.
- **Evidence**: storva `styles/tokens.test.ts`, `testing/colors.ts`.
- **Generalization test**: Yes. Any UI Quest with custom design tokens.

## Proposal: Run every blocking CI command before a build or test Checkpoint
- **Guild**: Testing/QA, annex `regression.md` ("Suite" block); Ops/Infra, "What
  blocks a deploy"
- **Logged by**: Warden, `/quest-forge ui-palette-refresh` (storva)
- **Gap**: Artificer's and Sentinel's "Suite" blocks cover only tests, so a doc line
  over the markdown limit (`guildhall check .`) reached Warden and would have turned
  CI red.
- **Proposed rule**: Before their Checkpoints, Artificer and Sentinel run every
  blocking CI command, including `guildhall check .`, and report it in the Suite block.
- **Evidence**: storva `docs/conformance.md` line 38 (101 chars); Warden F1.
- **Generalization test**: Yes. Any Quest whose CI has non-test blocking checks.

## Proposal: Add an icon library through one decorative wrapper
- **Guild**: UX/Frontend, "Accessibility baseline (WCAG AA)"; Security, "Dependencies"
- **Logged by**: Herald, `/quest-forge ui-icons-navigation` (storva)
- **Gap**: No Guild says how an icon library enters an app. Without a rule, icons get
  imported ad hoc, can leak accessible names into tested labels, and a barrel or dynamic
  import can bloat the bundle a PWA precaches.
- **Proposed rule**: An icon library is imported in exactly one wrapper component. The
  wrapper takes a closed union of role names, renders `aria-hidden` by default, and uses
  named imports only. A test enforces the import boundary, and the PR records the bundle
  delta against a stated budget.
- **Evidence**: storva `docs/features/ui-icons-navigation.md`, Scope 2, criteria 1, 2, 5.
- **Generalization test**: Yes. Any web UI Quest that adopts an icon library.

## Proposal: Budget a client library's size per route, not per bundle
- **Guild**: Architecture, performance budgets; Ops/Infra
- **Logged by**: Artificer, `/quest-forge ui-icons-navigation` (storva)
- **Gap**: A library whose base component is marked `"use client"` ships that base
  as client JS even when only server components use it, and Turbopack copies it into
  every route chunk that needs it instead of sharing one chunk. A total-bundle budget
  sized for one copy is then broken by the sum of small per-route copies.
- **Proposed rule**: State a size budget for a new client-side library per route
  chunk (or count one copy per route that uses it), and measure it after `next build`.
- **Evidence**: storva `lucide-react` 1.88: about 1 kB gzip in each of 11 route
  chunks, +11.3 kB total against a 5 kB total budget.
- **Generalization test**: Yes. Any Next.js Quest that adds a client-marked library.
