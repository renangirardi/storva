# Conformance

> /quest-adopt, upgrade, 2026-12-03. Guilds 0.1.33.

## Before
Measured at commit 6fe9582. Suite (vitest 5.1.2, Node v26.13.1): 150 files
passed; 1951 tests passed, 3 expected fail (`it.fails`, the accepted D1-D3),
1954 total. Type check (`tsc --noEmit`): pass. Build (`next build` and
`serwist build`): pass. ESLint: pass. `prettier --check`: pass.

Run the suite from `F:\Repos\storva` (uppercase drive letter). From `f:\`, all
150 files fail in `vitest.setup.ts` ("vitest is imported directly"): an
environment problem.

## Deviations
Rows 1-7 decided by the developer, Loremaster Checkpoint, 2026-12-03. Rows 8-17
decided by the developer, Artificer Checkpoint, 2026-12-03. Rows 18-20 decided by
the developer, Warden Checkpoint, 2026-12-03.

| # | Guild rule | Where | Found by | Decision |
|---|---|---|---|---|
| 1 | Data, "A database newer than the code" (`close`) | note 1 | Loremaster | backlog |
| 2 | Data, "Records that fail their schema on read" | note 2 | Loremaster | backlog |
| 3 | Data, "Modeling" (timestamps) | note 3 | Loremaster | backlog |
| 4 | Architecture, "Separation of concerns" (check) | note 4 | Loremaster | fix now (done) |
| 5 | Architecture, "Codebase map" (empty map) | note 5 | Loremaster | fix now (done) |
| 6 | Architecture, "Codebase map" (granularity) | note 6 | Loremaster | backlog |
| 7 | AI/Agents, "Size limits" (ADR, 80 lines) | note 7 | Loremaster | fix now (done) |
| 8 | Code Style, "File size" (`max-lines`) | 14 in 14 files | Artificer | baseline |
| 9 | Code Style, "Function size" | 30 in 27 files | Artificer | baseline |
| 10 | UX, "Design tokens" (`borderStrong`) | note 10 | Artificer | backlog |
| 11 | Ops, "Regression gates" (pre-push) | note 11 | Artificer | backlog |
| 12 | Testing, "Default framework" (alias) | note 12 | Artificer | fix now (done) |
| 13 | Ops, "Committing directly to `main`" | note 13 | Artificer | fix now (done) |
| 14 | Ops, "Lighthouse on the Preview" | note 14 | Artificer | backlog |
| 15 | UX, "Design tokens" (scan) | note 15 | Artificer | backlog |
| 16 | Documentation (README, architecture) | note 16 | Artificer | fix now (done) |
| 17 | Ops, "Regression gates" (`autoUpdate`) | note 17 | Artificer | accept |
| 18 | UX, "Controls that become unavailable" | note 18 | Warden | backlog |
| 19 | Testing, "Storage failures", navigation fake | note 19 | Warden | backlog |
| 20 | Ops, "Environment variables" (`.env.example`) | note 20 | Warden | fix now (done) |

1. `lib/db/openStorvaDatabase.ts` handles `versionchange` but not `close`;
   `hooks/useDatabaseGuard.ts` has no state for it. No test either.
2. `lib/db/listExercises.ts`, `getExercise.ts`, `listWorkouts.ts` and
   `getWorkout.ts` return stored records unchecked. A malformed one is never
   shown as such, and can break a whole screen: `formatExerciseSummary.ts` reads
   `measurement.kind` while `ExerciseList.tsx` renders. A malformed exercise blocking
   finish or expiry is the same cause, so it is part of this row. Already
   recorded, so not part of it: malformed sessions. Decision: its own backlog
   entry (`malformed-record-handling`), done before `data-export-import`
   (checking imports does not cover stored records).
3. `lib/domain/buildWorkoutSession.ts` sets `createdAt` and `updatedAt`, with
   the time from `components/StartWorkoutSection.tsx`, not the injected clock.
   The `workout-session` Brief says the hooks set them. Decision: low priority.
4. No `dependency-cruiser` in `package.json` or CI. Done: added,
   with `lint:deps` and a CI step. The tool confirms no violation (322 modules,
   1260 dependencies), so there is no dependency-cruiser baseline.
5. `docs/codemap.md` was an empty template. Written in this run.
6. `components/` is one flat folder for the shared controls and every feature's
   screens; `lib/domain/` and `lib/db/` each hold every feature. The map can
   then only name layers. Decision: no ADR; blocked on the Guild proposal about
   codemap versus flat folders (`guild-proposals.md`).
7. `docs/adr/0001-on-device-storage-with-indexeddb-and-dexie.md` had 91 lines; now 80.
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
12. Done: `vite-tsconfig-paths` removed; `vitest.config.mts` sets
    `resolve.tsconfigPaths: true` (Vite 8.4.0). Control, before removing it: with
    neither, 18 of 48 `lib/domain` files fail.
13. Earlier features were committed to `main` (`.quest-progress.json` notes). Done:
    from 2026-12-03 changes go through pull requests, recorded in
    `docs/architecture.md`, section 7. Branch protection was not verified.
14. No Preview was ever audited (`docs/accessibility.md`), so it is not known that
    the gate blocks. Check on the first pull request; it needs a live run.
15. No script scans for hardcoded values. A manual search of `app`, `components`
    and `styles/controls.ts` found only `1px` border widths.
16. Done: `README.md` lists `lint:deps` and row 11; `docs/architecture.md`
    (sections 2, 3 and 7) matches the current tooling and CI.
17. `vitest.config.mts`: `autoUpdate` rounds down, where the Guild says `true`.
    Decision: accept, no ADR, until the Guild proposal "Round the coverage ratchet
    down" (`guild-proposals.md`) is decided.
18. `ExerciseForm.tsx` (235) and `WorkoutForm.tsx` (350) set native `disabled` on the focused
    `Save`; a failed write does not move focus. The delete buttons in
    `DeleteExerciseSection.tsx` (108) and `DeleteWorkoutSection.tsx` (106) do the same while
    checking. Found by reading the code; not seen in a browser. Existing tests assert `disabled`,
    so the fix needs a Brief line first.
19. About 21 places in 14 test files fail a Dexie method, not the platform API
    (`spyOnStore` in `testing/rawIndexedDb.ts` does the latter). `AppShell.test.tsx` never calls
    `resetNavigation()`. Low priority: change them when a feature touches those tests.
20. Done: `.env.example` names `VERCEL_AUTOMATION_BYPASS_SECRET`, in a comment, as an optional
    CI-only GitHub secret, and no longer says there are no secrets. No value is committed.
