# Conformance

> /quest-adopt, upgrade, 2026-12-22. Guilds 0.1.57 (from 0.1.40).

## Before
Run on b0ddb7a, before any change. Suite (`vitest run --reporter=dot --silent`): 3431 passed,
3 expected fail (`it.fails`, the accepted D1-D3), 3434 total, 278 files. Type check, lint,
module boundaries, format check and build: pass. The total joins two runs: 276 files from
PowerShell, and the 2 `accessibility-workflow*` files from Git Bash. Those 2 start `bash`, which
is not on the PATH of PowerShell on this machine (`ENOENT`, 24 failures there; in Git Bash all
47 pass).

## Deviations
Row numbers continue from the earlier runs. Open rows are carried with their notes; rows done or
closed are in git at b0ddb7a (10, resolved by `ui-palette-refresh`, and 23, done) and, for older
ones, at c329254 and f1c184c. Architecture and Data, this run: rows 1-3 were checked again at
b0ddb7a; 37 and 38 are new. Most changes in both Guilds since 0.1.40 moved Next.js, Prisma and Dexie
rules to the stack profile (`guilds/stack/`); a moved rule is not a new one. "proposed" means the
developer has not decided yet.

| # | Guild rule | Where | Found by | Decision |
|---|---|---|---|---|
| 1 | Data, "A database newer than the code" (`close`) | note 1 | Loremaster | backlog |
| 2 | Data, "Records that fail their schema on read" | note 2 | Loremaster | backlog |
| 3 | Data, "Modeling" (timestamps) | note 3 | Loremaster | backlog |
| 8 | Code Style, "File size" (`max-lines`) | 14 in 14 files | Artificer | baseline |
| 9 | Code Style, "Function size" | 30 in 27 files | Artificer | baseline |
| 11 | Ops, "Regression gates" (pre-push) | note 11 | Artificer | tooling |
| 14 | Ops, "Lighthouse on the Preview" | note 14 | Artificer | tooling |
| 15 | UX, "Design tokens" (scan) | note 15 | Artificer | tooling |
| 18 | UX, "Controls that become unavailable" | note 18 | Warden | backlog |
| 19 | Testing, "Storage failures", navigation fake | note 19 | Warden | backlog |
| 29 | Documentation, "ADR format" (ADR 0001) | note 29 | Warden | accept |
| 32 | Testing, "Running the suite" (no console output) | note 32 | Warden | tooling |
| 33 | Product, "Feature size: one Artificer pass" (slice) | note 33 | Warden | backlog |
| 34 | AI/Agents, `features[]` and baseline (paused forge) | note 34 | Warden | accept |
| 37 | Data, "Records that fail their schema on read" | note 37 | Loremaster | backlog |
| 38 | Stack profile, "Pure folders: globals too" | note 38 | Loremaster | tooling |

1. `lib/db/openStorvaDatabase.ts` handles `versionchange` (line 76) but not `close`;
   `hooks/useDatabaseGuard.ts` has no state for it. No test either. Still so at b0ddb7a. The rule
   is now also in the stack profile, `device-storage.md`.
   Backlog entry: `database-close-handling` (`planned`).
2. `lib/db/listExercises.ts`, `getExercise.ts`, `listWorkouts.ts` and
   `getWorkout.ts` return stored records unchecked. A malformed one is never
   shown as such, and can break a whole screen: `formatExerciseSummary.ts` reads
   `measurement.kind` while `ExerciseListItem.tsx` renders. A malformed exercise blocking
   finish or expiry is the same cause, so it is part of this row. Already
   recorded, so not part of it: malformed sessions. Decision: its own backlog
   entry, done before `data-export-import` (checking imports does not cover
   stored records). At its `/quest-forge` size check (2026-12-05) that entry,
   `malformed-record-handling`, was split into four `planned` slices that
   replace it: `unreadable-exercise-at-finish`, `unreadable-exercise-records`,
   `unreadable-workout-records` and `unreadable-session-records` (the last adds
   session cases at the `workout-history` Herald Checkpoint: unknown `status`,
   non-string key).
   Still so at b0ddb7a: the four reads have no schema check, and `finishSessionRecord.ts` (34)
   still throws on an exercise it can't repair. All four slices are still `planned`. Finished
   sessions are read through `safeParse` in history and, since `progress-dashboard`, in
   `readTrainingFrequencyInputs.ts`, which counts and logs the unreadable ones.
3. `lib/domain/buildWorkoutSession.ts` sets `createdAt` and `updatedAt` (77-78), with
   the time from `components/StartWorkoutSection.tsx` (78), not the injected clock.
   The `workout-session` Brief says the hooks set them. Decision: low priority.
   Still so at b0ddb7a; `muscle_groups`, new since, gets its timestamps from the hooks.
   Backlog entry: `session-timestamps-from-hooks` (`planned`, low priority).
8. `eslint-suppressions.json`: 12 test files, `WorkoutForm.tsx` (333 lines) and
   `createSessionEditor.ts` (342). Splitting them changes source or tests.
9. Same file. Longest: `WorkoutForm` (273), `createSessionEditor` (268),
   `ExerciseForm` (173). 39 files in all have a row 8 or 9 violation.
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
    `include-hidden-files`; `.lighthouseci/` is never uploaded. Seen running on PR #10 (score
    100, artifact kept, bypass header `[redacted]`). Still open: no Preview has failed, so it
    is not seen that the gate goes red on a failing one, nor that its check is not green before
    the audit ends. To do: when a Preview fails, record that it blocked and whether
    `lhci autorun` still uploaded the report after the failed assertion.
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
37. An old rule, broken by a store added since 0.1.40. `listMuscleGroups.ts` (9) and
    `readTrainingFrequencyInputs.ts` (47) return `muscle_groups` records unchecked;
    `muscleGroupSchema` is not used on read. If one record has no text `name`, `isNameTaken`
    throws (`normalizeName.ts`, 7), so every add and every changed rename fails with a generic
    message (`createMuscleGroup.ts`, 29; `renameMuscleGroup.ts`, 33). An object as `name` would
    break the whole screen when rendered. Found by reading the code, not reproduced. The
    `muscle-group-management` Brief leaves this to the "sibling slices" of
    `unreadable-exercise-records`, but none of the four covers this store. Proposed: a new
    backlog entry, `unreadable-muscle-group-records`, before `data-export-import`, like the
    others. Why: it changes source, and only DevTools or a faulty import can cause it today.
38. New in `guilds/stack/lint-config.md` since 0.1.40, with no changelog entry; it backs
    Architecture, "Separation of concerns". `eslint.config.mjs` has no `no-restricted-globals` or
    `no-restricted-imports` for `process` in `lib/`. No non-test file in `lib/` uses `process`
    today, so only the guard is missing. Proposed: tooling. Why: it is lint config only, and no
    source file has to change. To do: add the override from the profile.
