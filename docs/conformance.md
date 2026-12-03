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
Rows 1-7 decided by the developer, Loremaster Checkpoint, 2026-12-03.

| # | Guild rule | Where | Found by | Decision |
|---|---|---|---|---|
| 1 | Data, "A database newer than the code" (`close`) | note 1 | Loremaster | backlog |
| 2 | Data, "Records that fail their schema on read" | note 2 | Loremaster | backlog |
| 3 | Data, "Modeling" (timestamps) | note 3 | Loremaster | backlog |
| 4 | Architecture, "Separation of concerns" (check) | note 4 | Loremaster | fix now |
| 5 | Architecture, "Codebase map" (empty map) | note 5 | Loremaster | fix now (done) |
| 6 | Architecture, "Codebase map" (granularity) | note 6 | Loremaster | backlog |
| 7 | AI/Agents, "Size limits" (ADR, 80 lines) | note 7 | Loremaster | fix now (done) |

1. `lib/db/openStorvaDatabase.ts` handles `versionchange` but not `close`;
   `hooks/useDatabaseGuard.ts` has no state for it. No test either.
2. `lib/db/listExercises.ts`, `getExercise.ts`, `listWorkouts.ts` and
   `getWorkout.ts` return stored records unchecked. A malformed one is never
   shown as such, and can break a whole screen: `formatExerciseSummary.ts` reads
   `measurement.kind` while `ExerciseList.tsx` renders. Already recorded, so not
   part of this row: malformed sessions, and a malformed exercise blocking
   finish or expiry. Decision: its own backlog entry, done before
   `data-export-import` (checking imports does not cover stored records).
3. `lib/domain/buildWorkoutSession.ts` sets `createdAt` and `updatedAt`, with
   the time from `components/StartWorkoutSection.tsx`, not the injected clock.
   The `workout-session` Brief says the hooks set them. Decision: low priority.
4. No `dependency-cruiser` in `package.json` or CI. The code has no violation:
   read from its imports, `lib` and `hooks` import nothing above them. The
   tool still has to confirm it.
5. `docs/codemap.md` was an empty template. Written in this run.
6. `components/` is one flat folder for the shared controls and every feature's
   screens; `lib/domain/` and `lib/db/` each hold every feature. The map can
   then only name layers. Decision: no ADR; blocked on the Guild proposal about
   codemap versus flat folders (`guild-proposals.md`).
7. `docs/adr/0001-on-device-storage-with-indexeddb-and-dexie.md` had 91 lines; now 80.
