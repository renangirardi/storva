# Conformance

> /quest-adopt, upgrade, 2026-12-05. Guilds 0.1.40 (from 0.1.35; includes 0.1.36, committed
> in b4cc375 without an upgrade run).

## Before
Measured at commit c329254, before any change of this run. Suite: 2096 tests passed, 3 expected
fail (`it.fails`, the accepted D1-D3), 2099 total, 164 files. Type check (`tsc --noEmit`): pass.
Build (`next build` and `serwist build`): pass. ESLint: pass. `prettier --check`: pass.
`lint:deps`: no violations, 358 modules, 1547 dependencies (type-only imports not checked).

Run the suite from `F:\Repos\storva` (uppercase drive letter): see row 11.

## After
Artificer, after its tooling change (Ops 0.1.12, row 14): suite 2096 passed, 3 expected fail,
2099 total, 164 files, run as `vitest run --reporter=dot --silent` (Testing 0.1.8). Type check,
ESLint, `prettier --check`, `lint:deps` (358 modules, 1547 dependencies) and build: pass.
Violation baseline unchanged (rows 8 and 9).

## Deviations
Row numbers continue from the 0.1.33 and 0.1.35 runs; open rows are carried with their notes.
Rows done or closed by 0.1.35 (6, 17, 21, 22, 24-28, 30, 31) are in git at c329254; those of
0.1.33 (4, 5, 7, 12, 13, 16, 20) at f1c184c. Rows 11, 14, 15 and 23 were decided at the 0.1.35
Artificer Checkpoint and 29 at its Warden Checkpoint (2026-12-03); 29 is about a record, not
design, so by the developer's decision it needs no ADR. Architecture and Data, this run: neither
Guild changed since 0.1.35 (no changelog entry), and the code breaks no old rule of theirs that
lacks a decision; rows 1-3 are carried with their backlog entries named. Rows 32-36 decided at
this run's Warden Checkpoint (2026-12-05); 35 (backlog entries over two sentences) and 36
(resolved Guild proposals archived) were fixed in the same commit, so they are not listed.

| # | Guild rule | Where | Found by | Decision |
|---|---|---|---|---|
| 1 | Data, "A database newer than the code" (`close`) | note 1 | Loremaster | backlog |
| 2 | Data, "Records that fail their schema on read" | note 2 | Loremaster | backlog |
| 3 | Data, "Modeling" (timestamps) | note 3 | Loremaster | backlog |
| 8 | Code Style, "File size" (`max-lines`) | 14 in 14 files | Artificer | baseline |
| 9 | Code Style, "Function size" | 30 in 27 files | Artificer | baseline |
| 10 | UX, "Design tokens" (`borderStrong`) | note 10 | Artificer | backlog |
| 11 | Ops, "Regression gates" (pre-push) | note 11 | Artificer | tooling |
| 14 | Ops, "Lighthouse on the Preview" | note 14 | Artificer | tooling |
| 15 | UX, "Design tokens" (scan) | note 15 | Artificer | tooling |
| 18 | UX, "Controls that become unavailable" | note 18 | Warden | backlog |
| 19 | Testing, "Storage failures", navigation fake | note 19 | Warden | backlog |
| 23 | Ops, "What blocks a deploy" (protection) | note 23 | Artificer | tooling |
| 29 | Documentation, "ADR format" (ADR 0001) | note 29 | Warden | accept |
| 32 | Testing, "Running the suite" (no console output) | note 32 | Warden | tooling |
| 33 | Product, "Feature size: one Artificer pass" (slice) | note 33 | Warden | backlog |
| 34 | AI/Agents, `features[]` and baseline (paused forge) | note 34 | Warden | accept |

1. `lib/db/openStorvaDatabase.ts` handles `versionchange` but not `close`;
   `hooks/useDatabaseGuard.ts` has no state for it. No test either. Still so at c329254.
   Backlog entry: `database-close-handling` (`planned`).
2. `lib/db/listExercises.ts`, `getExercise.ts`, `listWorkouts.ts` and
   `getWorkout.ts` return stored records unchecked. A malformed one is never
   shown as such, and can break a whole screen: `formatExerciseSummary.ts` reads
   `measurement.kind` while `ExerciseList.tsx` renders. A malformed exercise blocking
   finish or expiry is the same cause, so it is part of this row. Already
   recorded, so not part of it: malformed sessions. Decision: its own backlog
   entry, done before `data-export-import` (checking imports does not cover
   stored records). At its `/quest-forge` size check (2026-12-05) that entry,
   `malformed-record-handling`, was split into four `planned` slices that
   replace it: `unreadable-exercise-at-finish`, `unreadable-exercise-records`,
   `unreadable-workout-records` and `unreadable-session-records` (the last adds
   session cases at the `workout-history` Herald Checkpoint: unknown `status`,
   non-string key).
   Still so at c329254: the four reads above have no schema check.
   `workout-history` already reads finished sessions through `safeParse`
   (`lib/domain/historyEntry.ts`) and shows a failing one as unreadable.
3. `lib/domain/buildWorkoutSession.ts` sets `createdAt` and `updatedAt`, with
   the time from `components/StartWorkoutSection.tsx`, not the injected clock.
   The `workout-session` Brief says the hooks set them. Decision: low priority.
   Still so at c329254. Backlog entry: `session-timestamps-from-hooks` (`planned`, low priority).
8. `eslint-suppressions.json`: 12 test files, `WorkoutForm.tsx` (333 lines) and
   `createSessionEditor.ts` (342). Splitting them changes source or tests.
9. Same file. Longest: `WorkoutForm` (273), `createSessionEditor` (268),
   `ExerciseForm` (173). 39 files in all have a row 8 or 9 violation.
10. `styles/tokens.ts` has no `borderStrong`. Boundaries use `colors.textMuted`:
    `styles/controls.ts` (67, 85), `ConfirmDialog.tsx` (95), `ExercisePicker.tsx`
    (109, 179), `UpdateBanner.tsx` (36, 59); the divider in `SessionSetRow.tsx`
    (126) does too. `textMuted` is lighter than `borderStrong`, so no contrast
    failure. A visible source change, so it waits for a feature.
11. The hook passed from PowerShell (full run). `git hook run pre-push` from Git
    Bash at `/f/Repos/storva` failed: all 150 files. The developer reports that in
    another session a single test file passed in Git Bash from the same path, where
    Node saw `F:` (uppercase); the full suite and the hook were not run there. So it
    depends on the drive-letter case Node sees (`process-gaps.md`); why is unknown.
    To do: find why the suite sometimes fails from Git Bash on a lowercase drive letter, so the
    pre-push hook works from every shell.
14. Audited on PR #6 and PR #7 (`docs/accessibility.md`, score 100, home page only); the
    redacted report artifact was kept. Ops 0.1.12: the report now goes to `lighthouse-report/`
    (`upload.outputDir` in `lighthouserc.cjs`), is redacted there and uploaded without
    `include-hidden-files`; `.lighthouseci/` is never uploaded. Not yet seen running. Still
    open: no Preview has failed, so it is not seen that the gate goes red on a failing one, nor
    that its check is not green before the audit ends. To do: on the next PR, confirm the
    artifact is still kept and holds no secret; when a Preview fails, record that it blocked
    and whether `lhci autorun` still uploaded the report after the failed assertion.
15. No script scans for hardcoded values. A manual search of `app`, `components`
    and `styles/controls.ts` found only `1px` border widths. To do: add a check that finds
    hardcoded style values that should use design tokens.
18. `ExerciseForm.tsx` (235) and `WorkoutForm.tsx` (350) set native `disabled` on the focused
    `Save`; a failed write does not move focus. The delete buttons in
    `DeleteExerciseSection.tsx` (108) and `DeleteWorkoutSection.tsx` (106) do the same while
    checking. Found by reading the code; not seen in a browser. Existing tests assert `disabled`,
    so the fix needs a Brief line first.
19. About 21 places in 14 test files fail a Dexie method, not the platform API
    (`spyOnStore` in `testing/rawIndexedDb.ts` does the latter). `AppShell.test.tsx` never calls
    `resetNavigation()`. Low priority: change them when a feature touches those tests.
23. The branch protection and rulesets APIs both answer 403 on this private repository, so nothing
    forces CI to pass before a merge. Ops 0.1.12, "When branch protection is unavailable", makes
    this a tooling row with three choices: GitHub Pro, a public repository, or accept. To do: the
    developer chooses. Until then, merge only with every blocking job green; Warden lists the
    PR's checks at its Checkpoint.
29. ADR 0001 says `.env.example` lists no variables; stale since row 20 of the 0.1.33 run. It
    records what was decided.
32. With `--reporter=dot --silent`, 75 of 89 output lines are jsdom's "Not implemented:
    HTMLCanvasElement's getContext()", likely from axe's color-contrast check in the
    `vitest-axe` tests; `vitest.setup.ts` has no canvas stub. To do: stub it there and
    confirm the axe results do not change (a test-setup change, so with a suite comparison).
33. The paused Brief `docs/features/unreadable-exercise-at-finish.md` has 8 acceptance
    criteria, over the "more than six" signal, with no recorded choice to keep it whole. On
    resume, Herald re-runs the size check before its Checkpoint: trim to six or fewer, or
    record the developer's choice under Open questions.
34. The forge of `unreadable-exercise-at-finish` was paused before Herald's Checkpoint for
    this upgrade (developer, 2026-12-05): its `features[]` entry was removed and the draft
    Brief kept; the backlog says `planned`. Accepted: on resume, `/quest-forge` records the
    baseline first, then Herald reuses or reissues the draft. Guild proposal logged.
