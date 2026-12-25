# Feature backlog

Candidate features for this Quest, in loose one-to-two-sentence
form — not full specifications. Written by Herald in Vision Mode
during `/quest-embark`, and added to by Herald in Feature Brief
Mode whenever `/quest-forge <feature>` forges a feature that
wasn't already listed here. See the Product/Ideation Guild,
"Feature backlog format," for the full rule this file follows.

Each entry: one to two sentences, tagged with a status.

- **Status values**: `planned` (not yet forged) | `in-progress`
  (a `/quest-forge` invocation is under way) | `done`
  (implemented, tested, and reviewed).

## Entries

Resolved (`done`) entries are in `docs/feature-backlog-archive.md`.

All slices of `malformed-record-handling` are done (`unreadable-exercise-*`, `unreadable-workout-*`
and `unreadable-session-records`), and so is `unreadable-muscle-group-records`. Repair means delete
only, except for a damaged `muscleGroupIds` or `archivedAt`; editing a damaged record is a later
feature.

All three slices of `data-export-import` are done (`data-export`, `data-import`, `export-reminder`).
Older Briefs still use that name.

- **session-timestamps-from-hooks** — `planned` (low priority)
  Let the database hooks set a new session's timestamps from the injected
  clock, as ADR 0001 and the `workout-session` Brief say.
- **unreadable-exercise-dialog-focus** — `planned` (low priority)
  Keep focus on `/exercises` when another window deletes or repairs an unreadable exercise while
  its delete dialog is open, as `/workouts` does (`unreadable-workout-list`, Warden note 10; found
  by reading the code, not reproduced).
- **no-scroll-tests-check-too-early** — `planned` (low priority)
  Three "no scroll" tests in `SessionScreen.scroll-guards.test.tsx` (150-225) can pass before a late
  scroll runs: use `settleOn` or a visible signal plus `flushEffects` (Warden,
  `load-sensitive-tests`).
- **unreadable-log-test-failure** — `planned` (low priority)
  `EditWorkoutScreen.unreadable-log.test.tsx` failed once in a sharded run: seen once, not
  reproduced in 37 runs under load, cause unknown. Read the message if it fails again.
- **rest-over-at-exercise-change** — `planned` (low priority)
  Keep "Rest over" when the rest ends in the instant after the current exercise changes: today it
  may be cleared at once (`useRestTimer.ts`, 78-106; read in the code, not reproduced).
- **pager-focus-before-effects** — `planned` (low priority)
  Keep the focus move of a history pager tap made before the list's first effects run
  (`useHistoryListFocus.ts`, 31-36; read in the code, not reproduced).
- **muscle-group-delete-focus** — `planned` (low priority)
  Move focus to `New muscle group` after a delete even when the live query removes the row before
  React renders `deleted` (`MuscleGroupRow.tsx`, `useMuscleGroupDelete.ts`): focus is lost.
  Reproduced only with React delayed by the probe of `load-sensitive-tests`.
- **platform-level-failure-tests** — `planned` (low priority)
  Simulate storage failures through the platform API instead of Dexie
  methods, and reset the navigation fake in the `AppShell` tests.
- **service-worker-in-next-build** — `planned`
  Generate the service worker inside `next build` so the deploy works with
  Vercel's Next.js build adapter, then remove the `NEXT_ENABLE_ADAPTER=0`
  project variable that turns it off. Today `serwist build` runs after
  `next build`, but the adapter moves prerendered pages to
  `.next/server/route-cache/` and copies `public/` before `sw.js` exists
  (2026-12-04).
- **exercise-list-long-name-wrap** — `planned` (low priority)
  Let a long unbroken exercise name wrap in `/exercises` rows (`wrapTextStyle`),
  as `WorkoutList` and history rows already do (Warden, `ui-icons-actions-lists`).
- **test-colour-helpers-shared** — `planned` (low priority)
  Replace the local colour helpers in `UpdateBanner.test.tsx` and
  `ConfirmDialog.test.tsx` with `testing/colors.ts` (Warden F3,
  `ui-palette-refresh`). Helper moves only; no assertion changes.
- **matching-test-files** — `planned` (low priority)
  Give the 12 components and 9 muscle group files in `lib/` without a same-named test file one
  of their own, by adding or moving tests (`docs/conformance.md`, rows 39-40).
- **update-banner-after-dialog** — `planned` (low priority)
  When the update banner arrives while a dialog is open, scroll the control that gets focus back on
  close clear of the banner: today it can stay partly covered. Reproduced in a browser on
  `/exercises/edit` and `/workouts/new` (Warden, `update-banner-focus-clearance`).
- **update-banner-later-focus** — `planned` (low priority)
  Move focus somewhere useful after `Later`: the focused button is removed with the banner and
  nothing takes the focus (`UpdateBanner.tsx`; read in the code, not reproduced).
- **scroll-test-teardown-order** — `planned` (low priority)
  Make `endScrollTest` in `testing/sessionScrollScreen.tsx` unmount the screen before removing
  `scrollIntoView` and disposing the DB, so a late scroll can't leak into the next test (Warden W4,
  `session-edit-sets-on-demand`). Teardown only; no assertion changes.


The next six entries are experience features requested on 2026-12-14.
`exercise-muscle-groups` needs `muscle-group-management`, and
`progress-dashboard` needs both.

- **blocked-screen-brand-mark** — `planned` (low priority)
  Give the blocked-database screen's `storva` heading the same brand mark as Home
  (`home-title-refresh`), keeping `DatabaseBlockedMessage.tsx` within its size baseline.
- **pre-commit-lint-format** — `in-progress`
  Run `eslint` and `prettier --check` on staged files before each commit (or in `pre-push`),
  so lint and format failures stop locally instead of in PR CI. See
  `process-gaps/2026-12-16-no-pre-commit-lint-or-format.md`. Add an
  `npm run check:ci` script running every CI-blocking command, which agents run before each
  Checkpoint (Testing/QA Guild, "Reporting at the Checkpoint", Guilds 0.1.50).
