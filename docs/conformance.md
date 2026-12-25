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
b0ddb7a; 37 and 38 are new; 39-42 are from Artificer (57806f7). Most changes in both Guilds since
0.1.40 moved Next.js, Prisma and Dexie rules to the stack profile (`guilds/stack/`); a moved rule is
not a new one. "proposed" means the developer has not decided yet.

| # | Guild rule | Where | Found by | Decision |
|---|---|---|---|---|
| 1 | Data, "A database newer than the code" (`close`) | note 1 | Loremaster | done |
| 2 | Data, "Records that fail their schema on read" | note 2 | Loremaster | done |
| 3 | Data, "Modeling" (timestamps) | note 3 | Loremaster | backlog |
| 8 | Code Style, "File size" (`max-lines`) | 14 in 14 files | Artificer | baseline |
| 9 | Code Style, "Function size" | 21 in 20 files | Artificer | baseline |
| 11 | Ops, "Regression gates" (pre-push) | note 11 | Artificer | tooling |
| 14 | Ops, "Lighthouse on the Preview" | note 14 | Artificer | tooling |
| 15 | UX, "Design tokens" (scan) | note 15 | Artificer | tooling |
| 18 | UX, "Controls that become unavailable" | note 18 | Warden | done |
| 19 | Testing, "Storage failures", navigation fake | note 19 | Warden | backlog |
| 29 | Documentation, "ADR format" (ADR 0001) | note 29 | Warden | accept |
| 32 | Testing, "Running the suite" (no console output) | note 32 | Warden | tooling |
| 33 | Product, "Feature size: one Artificer pass" (slice) | note 33 | Warden | done |
| 34 | AI/Agents, `features[]` and baseline (paused forge) | note 34 | Warden | done |
| 37 | Data, "Records that fail their schema on read" | note 37 | Loremaster | done |
| 38 | Stack profile, "Pure folders: globals too" | note 38 | Loremaster | done |
| 39 | Testing, "Which files need a test" | note 39 | Artificer | backlog |
| 40 | Testing, "File organization" (`/lib`) | note 40 | Artificer | backlog |
| 41 | Testing, the two test-existence scripts | note 41 | Artificer | tooling |
| 42 | Monitoring, "Incident response" (log window) | note 42 | Artificer | done |
| 43 | Testing, "Effect cleanup" (stack recipe) | note 43 | Warden | done |
| 44 | Testing, "Clock and time zones" (stack recipe) | note 44 | Warden | done |
| 45 | UX, "Fixed and sticky bars" | note 45 | Warden | done |
| 46 | Product, "Feature size: one Artificer pass" | note 46 | Warden | accept |
| 47 | Documentation, stale record | note 47 | Warden | done |

1. Done 2026-12-25 (`database-close-handling`): `lib/db/watchForBrowserClose.ts` closes the
   database for good when the browser closes it, and `hooks/useDatabaseGuard.ts` shows the
   blocked screen and logs the close. Before, `openStorvaDatabase.ts` handled `versionchange`
   only, and Dexie reopened the database silently.
2. Done 2026-12-24. Resolved 2026-12-23: finish (`unreadable-exercise-at-finish`),
   `listExercises.ts` (`unreadable-exercise-list`), `getExercise.ts`
   (`unreadable-exercise-editing`), workout screens, saves and Start for exercises
   (`unreadable-exercise-in-workouts`), and `listWorkouts.ts` (`unreadable-workout-list`), Home and
   Start for workouts (`unreadable-workout-start`), and `getWorkout.ts`, name checks, save and
   archive (`unreadable-workout-editing`). Last, 2026-12-24: stored `workout_sessions` records
   with an unknown `status` or a non-string key (`unreadable-session-records`). `muscle_groups`
   is row 37.
3. `lib/domain/buildWorkoutSession.ts` sets `createdAt` and `updatedAt` (77-78), with
   the time from `components/StartWorkoutSection.tsx` (64), not the injected clock.
   The `workout-session` Brief says the hooks set them. Decision: low priority.
   Still so at b0ddb7a; `muscle_groups`, new since, gets its timestamps from the hooks.
   Backlog entry: `session-timestamps-from-hooks` (`planned`, low priority).
8. `eslint-suppressions.json`: 12 test files, `WorkoutForm.tsx` (330 lines) and
   `createSessionEditor.ts` (337). Splitting them changes source or tests.
9. Same file, no test file among them. Longest: `WorkoutForm` (270), `createSessionEditor`
   (261), `ExerciseForm` (172). 31 files in all have a row 8 or 9 violation. Counted on
   2026-12-23; no rule added by this upgrade has a violation, so the baseline is unchanged.
11. The pre-push hook runs the suite, which fails on a lowercase drive letter: all 150 files
    from Git Bash at `/f/Repos/storva` in an earlier run. Reproduced at 57806f7 (Vitest 5.1.2):
    one test file fails from `f:\` and passes from `F:\`. The process gap was closed with no
    guildhall action, as an environment or Vitest issue (`process-gaps/archive/`, 2026-12-14),
    so the row is still needed here. `README.md` documents the workaround.
    To do: find why, so the pre-push hook works from every shell.
14. Audits so far scored 100, home page only (`docs/accessibility.md`). Still open: no Preview has
    failed, so it is not seen that the gate goes red on a failing one, nor that its check is not
    green before the audit ends. To do: when a Preview fails, record that it blocked and whether
    `lhci autorun` still uploaded the report after the failed assertion. On 2026-12-22, the
    listed workflow runs had 112 successes, 38 skips and no failure.
15. No script scans for hardcoded values. `styles/tokens.test.ts` and `boundaries.test.ts`
    check the palette and where one token is used, not literals. A search of `app`,
    `components` and `styles/` at 57806f7 found no hex colour and no size over `1px` outside
    `styles/tokens.ts`. To do: add a check that finds hardcoded values that should be tokens.
18. Done 2026-12-25 (`focus-on-unavailable-controls`): `aria-disabled` and a guard; the look
    stays unchanged while busy, as the developer confirmed. As found: native `disabled` on the
    focused button, and a failed write does not move focus (lines at b35a19a): `ExerciseForm`
    (235), `WorkoutForm` (352), `DeleteExerciseSection` (109), `DeleteWorkoutSection` (120),
    `DeleteHistoryEntrySection` (40), `MuscleGroupAddForm` (47) and `MuscleGroupRenameForm`
    (59, 66). Found by reading the code; not seen in a browser.
19. Up to about 50 places in 31 test files (b35a19a) replace a Dexie method, not the platform API
    (`spyOnStore` in `testing/rawIndexedDb.ts` does the latter). `AppShell.test.tsx` never calls
    `resetNavigation()`. Low priority: change them when a feature touches those tests.
29. ADR 0001 says `.env.example` lists no variables; stale since row 20 of the 0.1.33 run. It
    records what was decided.
32. With `--reporter=dot --silent`, 131 output lines (b35a19a) are jsdom's "Not implemented:
    HTMLCanvasElement's getContext()", likely from axe's color-contrast check in the
    `vitest-axe` tests; `vitest.setup.ts` has no canvas stub. To do: stub it there and
    confirm the axe results do not change (a test-setup change, so with a suite comparison).
33. Done 2026-12-23: on resume, Herald re-ran the size check and trimmed the draft Brief
    `docs/features/unreadable-exercise-at-finish.md` from 8 acceptance criteria to 6, with
    checks of existing behaviour now references to existing tests (its Open question 10).
34. Done 2026-12-23. The forge of `unreadable-exercise-at-finish` was paused before Herald's
    Checkpoint for an upgrade (developer, 2026-12-05), its `features[]` entry removed and the
    draft kept. On resume, the baseline and a new `features[]` entry were recorded and the Brief
    reissued in place. Guild proposal logged.
37. Done 2026-12-24 (`unreadable-muscle-group-records`): each reader checks each record against
    `muscleGroupSchema`. As found, by reading the code: `listMuscleGroups.ts` (9) and
    `readTrainingFrequencyInputs.ts` (47), a store added since 0.1.40, returned `muscle_groups`
    records unchecked. One with no text `name` made `isNameTaken` throw (`normalizeName.ts`, 7),
    so every add and changed rename failed with a generic message (`createMuscleGroup.ts`, 29;
    `renameMuscleGroup.ts`, 33), and an object as `name` would break the whole screen. The
    `muscle-group-management` Brief left this to the "sibling slices" of
    `unreadable-exercise-records`, none of which covers this store. Decided 2026-12-22: its own
    backlog entry, before `data-export-import`; only DevTools or a faulty import could cause it.
38. New in `guilds/stack/lint-config.md` since 0.1.40. Decided and done 2026-12-22:
    `eslint.config.mjs` bans the `process` global and imports in non-test `lib/` files. Checked
    with probe files; no violation in the code.
39. Not a new rule (it was in the Testing/QA Guild at 0.1.40), and not recorded before. These
    `components/` files have state or an `on*` prop and no test file of their own: `HistoryPager`,
    `MeasurementKindField`, `MuscleGroupPicker`, `MuscleGroupRenameForm`, `MuscleGroupRow`,
    `MuscleGroupRowActions`, `SessionDurationField`, `SessionEditorActions`,
    `SessionLoadFields`, `WorkoutActionsSection`, `WorkoutItemActions`, `useArchiveWorkout`. A
    parent's test runs 100% of the lines of all 12 (2026-12-22); only the matching file is
    missing. `/hooks` is agent-reviewed and was not assessed. Why backlog: it adds tests.
40. Not a new rule either. No same-named test file for `createMuscleGroup`, `deleteMuscleGroup`,
    `findMissingMuscleGroupIds`, `findMuscleGroupExerciseNames`, `listMuscleGroups`,
    `renameMuscleGroup`, `seedDefaultMuscleGroups` (`lib/db/`), `exerciseMuscleGroups` and
    `validateMuscleGroupName` (`lib/domain/`). Suites named by behaviour sit beside them, and
    `/lib` line coverage is 99%. Why backlog: it moves or adds tests.
41. No script checks that `/lib` files and components with state or handlers have a test file.
    Why tooling: script and CI only. It would fail on rows 39 and 40 today, so it needs those
    done first, or their files listed as known.
42. Done 2026-12-22: 1 hour on Vercel Hobby, recorded in `docs/architecture/ci-and-deploy.md`.
43. Done 2026-12-25 (`load-sensitive-tests`). The empty `act` added on 2026-12-22 was not enough:
    with React delayed by a probe, 30 tests failed, and 6 more in later runs. They now wait for the
    result or run the pending effects first. In the last full probe run only 1 failed (an app race,
    `muscle-group-delete-focus`); under 20 CPU loaders the 3 load-only files passed 30 of 30 runs
    each. Rare cases may remain. The cause of the CI failures stays "likely".
44. Done 2026-12-22, with 43: `isSessionExpired.test.ts` restores the resolved zone and never
    deletes `TZ`. Accepted by reading; not run on Windows.
45. Done 2026-12-25 (`update-banner-focus-clearance`): the banner reserves
    `scroll-padding-bottom` while shown. Deviation from rule 1: the height is measured, not
    constant, because its text and buttons wrap (82 to 238 px seen), so no constant fits.
46. Seven Briefs since 0.1.40 have 7 to 19 criteria; only `workout-form-item-actions-icons` was
    found to record the choice to stay whole. Why accept: the features are already built.
47. Done 2026-12-22: the `home-title-refresh` Lighthouse row in `docs/accessibility.md` now
    points to the 2026-12-21 run on `30f8606` (100), which includes 8c20095.
