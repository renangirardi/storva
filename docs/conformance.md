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
| 1 | Data, "A database newer than the code" (`close`) | note 1 | Loremaster | backlog |
| 2 | Data, "Records that fail their schema on read" | note 2 | Loremaster | backlog |
| 3 | Data, "Modeling" (timestamps) | note 3 | Loremaster | backlog |
| 8 | Code Style, "File size" (`max-lines`) | 14 in 14 files | Artificer | baseline |
| 9 | Code Style, "Function size" | 26 in 23 files | Artificer | baseline |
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
| 38 | Stack profile, "Pure folders: globals too" | note 38 | Loremaster | done |
| 39 | Testing, "Which files need a test" | note 39 | Artificer | backlog |
| 40 | Testing, "File organization" (`/lib`) | note 40 | Artificer | backlog |
| 41 | Testing, the two test-existence scripts | note 41 | Artificer | tooling |
| 42 | Monitoring, "Incident response" (log window) | note 42 | Artificer | done |
| 43 | Testing, "Effect cleanup" (stack recipe) | note 43 | Warden | backlog |
| 44 | Testing, "Clock and time zones" (stack recipe) | note 44 | Warden | backlog |
| 45 | UX, "Fixed and sticky bars" | note 45 | Warden | backlog |
| 46 | Product, "Feature size: one Artificer pass" | note 46 | Warden | accept |
| 47 | Documentation, stale record | note 47 | Warden | fix now |

1. `lib/db/openStorvaDatabase.ts` handles `versionchange` (line 76) but not `close`;
   `hooks/useDatabaseGuard.ts` has no state for it. No test either. Still so at b0ddb7a. The rule
   is now also in the stack profile, `device-storage.md`.
   Backlog entry: `database-close-handling` (`planned`).
2. `lib/db/listExercises.ts`, `getExercise.ts`, `listWorkouts.ts` and `getWorkout.ts` return
   stored records unchecked, so a malformed one can break a whole screen
   (`formatExerciseSummary.ts` reads `measurement.kind` while `ExerciseListItem.tsx` renders),
   and `finishSessionRecord.ts` (34) throws on an exercise it can't repair. Still so at b0ddb7a.
   Four `planned` entries, before `data-export-import` (checking imports does not cover stored
   records): `unreadable-exercise-at-finish`, `unreadable-exercise-records`,
   `unreadable-workout-records`, `unreadable-session-records` (also: unknown `status`,
   non-string key).
3. `lib/domain/buildWorkoutSession.ts` sets `createdAt` and `updatedAt` (77-78), with
   the time from `components/StartWorkoutSection.tsx` (78), not the injected clock.
   The `workout-session` Brief says the hooks set them. Decision: low priority.
   Still so at b0ddb7a; `muscle_groups`, new since, gets its timestamps from the hooks.
   Backlog entry: `session-timestamps-from-hooks` (`planned`, low priority).
8. `eslint-suppressions.json`: 12 test files, `WorkoutForm.tsx` (336 lines) and
   `createSessionEditor.ts` (337). Splitting them changes source or tests.
9. Same file, no test file among them. Longest: `WorkoutForm` (275), `createSessionEditor`
   (261), `ExerciseForm` (172). 35 files in all have a row 8 or 9 violation. Counted at
   57806f7; no rule added by this upgrade has a violation, so the baseline is unchanged.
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
18. Native `disabled` on the focused button, and a failed write does not move focus (lines at
    b35a19a): `ExerciseForm` (235), `WorkoutForm` (352), `DeleteExerciseSection` (109),
    `DeleteWorkoutSection` (120), `DeleteHistoryEntrySection` (40), `MuscleGroupAddForm` (47) and
    `MuscleGroupRenameForm` (59, 66). Found by reading the code; not seen in a browser. Existing
    tests assert `disabled`, so the fix needs a Brief line first.
19. Up to about 50 places in 31 test files (b35a19a) replace a Dexie method, not the platform API
    (`spyOnStore` in `testing/rawIndexedDb.ts` does the latter). `AppShell.test.tsx` never calls
    `resetNavigation()`. Low priority: change them when a feature touches those tests.
29. ADR 0001 says `.env.example` lists no variables; stale since row 20 of the 0.1.33 run. It
    records what was decided.
32. With `--reporter=dot --silent`, 131 output lines (b35a19a) are jsdom's "Not implemented:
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
    `unreadable-exercise-records`, but none of the four covers this store. Decided 2026-12-22: a new
    backlog entry, `unreadable-muscle-group-records`, before `data-export-import`, like the
    others. Why: it changes source, and only DevTools or a faulty import can cause it today.
38. New in `guilds/stack/lint-config.md` since 0.1.40. Decided and done 2026-12-22:
    `eslint.config.mjs` bans the `process` global and imports in non-test `lib/` files. Checked
    with probe files; no violation in the code.
39. Not a new rule (it was in the Testing/QA Guild at 0.1.40), and not recorded before. These
    `components/` files have state or an `on*` prop and no test file of their own: `HistoryPager`,
    `MeasurementKindField`, `MuscleGroupPicker`, `MuscleGroupRenameForm`, `MuscleGroupRow`,
    `MuscleGroupRowActions`, `RestTimerButton`, `SessionDurationField`, `SessionEditorActions`,
    `SessionLoadFields`, `WorkoutActionsSection`, `WorkoutItemActions`, `useArchiveWorkout`. A
    parent's test runs 100% of the lines of all 13 (2026-12-22); only the matching file is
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
43. Two tests fail now and then: `SessionScreen.progress-bar.test.tsx` (239; once at b35a19a, with
    coverage) and `DeleteExerciseSection.test.tsx` ("re-checks on confirm"; CI on `main`, bd15f26).
    Likely cause, not reproduced on demand: they assert on an effect right after a DOM wait. To do:
    flush effects first. Why backlog: it changes tests; do it early, as it can turn CI red.
44. New wording since 0.1.40. `lib/domain/isSessionExpired.test.ts` (14) restores the zone with
    `delete process.env.TZ`, which on Windows keeps the last zone. Its tests pass. Do it with 43.
45. New since 0.1.40. `UpdateBanner.tsx` (23) is sticky at the bottom, can grow by wrapping, and
    sets no `scroll-padding-bottom`, so it may cover the focused control. Read, not seen in a
    browser.
46. Seven Briefs since 0.1.40 have 7 to 19 criteria; only `workout-form-item-actions-icons` was
    found to record the choice to stay whole. Why accept: the features are already built.
47. `docs/accessibility.md` (34) says the `home-title-refresh` audit is pending, but 30f8606,
    audited on 2026-12-21 with score 100, includes it (8c20095). Why fix now: one line of docs.
