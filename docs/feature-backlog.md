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

The next three are the slices of `data-export-import` (developer, 2026-12-24). Older Briefs still
use that name. "Proposed" defaults are Herald's, to confirm at each slice's own Checkpoint.

- **data-export** — `in-progress`
  Export all app data to a JSON file from Settings, never leaving out a damaged record without
  saying so. Owns the file format, its validator and `meta.lastExportAt`
  (`docs/features/data-export.md`).
- **data-import** — `planned` (needs `data-export`; ideally shipped with it)
  Import a backup file from Settings, replacing all data after confirmation, in one transaction over
  the four stores; refuse a damaged file or one from a newer version. Completes Quest Brief
  criterion 4. Reuses the validator and the `ConfirmDialog` content of `data-export`.
  - Required: stored timestamps are UTC `Z` only, so an import converts offset timestamps to `Z` or
    rejects the file (from `workout-history`, Sentinel D1). Proposed: reject.
  - Required: `meta`, with `lastExportAt`, is untouched. `createdAt` and `updatedAt` are kept: the
    hooks fill them only when absent, so clear and then add, never update.
  - Proposed, files: 50 MB limit, checked before reading. Any damaged record or an `id` twice in a
    store refuses the whole file, naming the record type. Repeated names and links to missing
    records are accepted. Unknown fields are not imported, and the confirmation says so. An empty
    backup is accepted with a clear warning; default muscle groups are not re-created.
  - Proposed, sessions in progress: one on the device doesn't block, but the confirmation says it
    will be lost. Those in the file are restored, and the usual expiry may end an old one, which the
    confirmation says. Several are accepted.
  - Proposed, screen: the confirmation shows the backup's date and the record counts now (unreadable
    included) and in the file, focus on `Cancel`. Success shows the imported counts. A failure ends
    with `Your data hasn't changed.` Other windows are not locked: a value typed there before the
    import can still be saved over an imported record (known limitation).
  - From Warden on `data-export`: cap the validator's issue path list before logging or showing it
    (500,000 invalid entries gave 11.9 MB).
- **export-reminder** — `planned` (needs `data-export`)
  Remind on Home when a workout was finished after the last export (ADR 0007), as a pure function of
  now, `lastExportAt`, the latest finished session and `storagePersistence`, plus one component. A
  malformed `lastExportAt` counts as never exported.
  - Proposed: after 14 days, or 3 when storage is not persistent; with no export ever, as soon as
    one workout is finished, so also right after an import on a new phone. The text is `You have
    workouts that aren't in a backup.`, with a link to the Backup section and a `Later` button that
    hides it for 3 days. It can't be turned off. Edits to exercises or workouts don't trigger it.
- **database-close-handling** — `planned`
  Detect when the browser closes the database, for example when site data
  is cleared, so screens stop waiting on "Loading..." and say what to do.
- **session-timestamps-from-hooks** — `planned` (low priority)
  Let the database hooks set a new session's timestamps from the injected
  clock, as ADR 0001 and the `workout-session` Brief say.
- **unreadable-exercise-dialog-focus** — `planned` (low priority)
  Keep focus on `/exercises` when another window deletes or repairs an unreadable exercise while
  its delete dialog is open, as `/workouts` does (`unreadable-workout-list`, Warden note 10; found
  by reading the code, not reproduced).
- **focus-on-unavailable-controls** — `planned`
  Keep focus when `Save` or a Delete button becomes unavailable while
  focused, with a Brief first because existing tests assert `disabled`.
  Includes an unreadable workout's Delete that is blocked after a slow in-progress check, and the
  flaky `HomeUnreadableWorkouts.inProgress.test.tsx`, which has the same cause.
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
- **effect-flush-other-tests** — `planned` (low priority)
  Check and flush effects in `ConfirmedDiscardButton.test.tsx`, `MuscleGroupsScreen.test.tsx`
  and `HomeSessionSection.test.tsx`, which may share the race of `intermittent-effect-tests`
  (its Feature Brief, question 3). No failure seen yet; no assertion changes.
- **matching-test-files** — `planned` (low priority)
  Give the 12 components and 9 muscle group files in `lib/` without a same-named test file one
  of their own, by adding or moving tests (`docs/conformance.md`, rows 39-40).
- **update-banner-focus-clearance** — `planned`
  Keep the sticky update banner from covering the focused control near the bottom edge, also when
  its text wraps. Confirm it in a browser first (`docs/conformance.md`, row 45).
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
- **pre-commit-lint-format** — `planned`
  Run `eslint` and `prettier --check` on staged files before each commit (or in `pre-push`),
  so lint and format failures stop locally instead of in PR CI. See
  `process-gaps/2026-12-16-no-pre-commit-lint-or-format.md`. Add an
  `npm run check:ci` script running every CI-blocking command, which agents run before each
  Checkpoint (Testing/QA Guild, "Reporting at the Checkpoint", Guilds 0.1.50).
