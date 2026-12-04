# Conformance

> /quest-adopt, upgrade, 2026-12-03. Guilds 0.1.35 (from 0.1.33).

## Before
Measured at commit f1c184c, before any change of this run. Suite: 1951 tests passed, 3 expected
fail (`it.fails`, the accepted D1-D3), 1954 total. Type check (`tsc --noEmit`): pass. Build
(`next build` and `serwist build`): pass. ESLint: pass. `prettier --check`: pass. `lint:deps`:
no violations, 322 modules, 1260 dependencies (type-only imports not checked).

Run the suite from `F:\Repos\storva` (uppercase drive letter): see row 11.

## Deviations
Row numbers continue from the 0.1.33 run. Open rows of that run are kept unchanged; its rows
already done (4, 5, 7, 12, 13, 16 and 20) are in git at f1c184c. Rows 6 and 21 decided by the
developer at the Loremaster Checkpoint, 11, 14, 15, 17, 22 and 23 at the Artificer
Checkpoint, and 24-31 (and note 14's last part) at the Warden Checkpoint, 2026-12-03. The rows
accepted there are about records, not design, so by the developer's decision they need no ADR.

| # | Guild rule | Where | Found by | Decision |
|---|---|---|---|---|
| 1 | Data, "A database newer than the code" (`close`) | note 1 | Loremaster | backlog |
| 2 | Data, "Records that fail their schema on read" | note 2 | Loremaster | backlog |
| 3 | Data, "Modeling" (timestamps) | note 3 | Loremaster | backlog |
| 6 | Architecture, "Codebase map" | note 6 | Loremaster | fix now (done) |
| 8 | Code Style, "File size" (`max-lines`) | 14 in 14 files | Artificer | baseline |
| 9 | Code Style, "Function size" | 30 in 27 files | Artificer | baseline |
| 10 | UX, "Design tokens" (`borderStrong`) | note 10 | Artificer | backlog |
| 11 | Ops, "Regression gates" (pre-push) | note 11 | Artificer | tooling |
| 14 | Ops, "Lighthouse on the Preview" | note 14 | Artificer | tooling |
| 15 | UX, "Design tokens" (scan) | note 15 | Artificer | tooling |
| 17 | Ops, "Regression gates" (`autoUpdate`) | note 17 | Artificer | accept (closed) |
| 18 | UX, "Controls that become unavailable" | note 18 | Warden | backlog |
| 19 | Testing, "Storage failures", navigation fake | note 19 | Warden | backlog |
| 21 | Architecture, annex `codemap.md` (size) | note 21 | Loremaster | fix now (done) |
| 22 | Ops, "A Quest not linked to Vercel yet" | note 22 | Artificer | fix now (done) |
| 23 | Ops, "What blocks a deploy" (protection) | note 23 | Artificer | tooling |
| 24 | Architecture, annex `codemap.md` (beep) | note 24 | Warden | fix now (done) |
| 25 | Architecture, annex `codemap.md` (`meta`) | note 25 | Warden | fix now (done) |
| 26 | Documentation, "ADR format" (confirmation) | note 26 | Warden | fix now (done) |
| 27 | /quest-adopt, "Deciding a deviation" (pointer) | note 27 | Warden | fix now (done) |
| 28 | Ops, "A Quest not linked to Vercel yet" (docs) | note 28 | Warden | fix now (done) |
| 29 | Documentation, "ADR format" (ADR 0001) | note 29 | Warden | accept |
| 30 | Documentation, "ADR format" (ADRs 0006, 0008) | note 30 | Warden | fix now (done) |
| 31 | /quest-adopt, "Deciding a deviation" (row 17) | note 31 | Warden | accept |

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
6. `components/` (37 source files), `lib/domain/` (48) and `lib/db/` (32) are flat. Done:
   `docs/codemap.md` has the "Features" section that the codemap annex now requires, so the map
   does not need the folders split by feature. Backlog entry `split-modules-by-feature` removed.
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
14. No Preview was ever audited (`docs/accessibility.md`), so it is not known that the Lighthouse
    gate audits the Vercel Preview and blocks a failing one. It needs a live run. GitHub showed no
    deployments on 2026-12-03. To do: before linking Vercel, run `lhci autorun` against
    `next start` on `main`; on the first pull request after linking, confirm that the gate
    audits the Preview and blocks, and record it in `docs/accessibility.md`. Also check that the
    report artifact is kept (`accessibility.yml`). The report would contain the
    bypass secret: `lighthouserc.cjs` sends it in `extraHeaders`, which Lighthouse writes to the
    report's settings (confirmed by reading the code, not run). So before uploading
    `.lighthouseci/` (`include-hidden-files`) or making the repository public (row 23), keep it
    out of the report. The upload is not changed now.
15. No script scans for hardcoded values. A manual search of `app`, `components`
    and `styles/controls.ts` found only `1px` border widths. To do: add a check that finds
    hardcoded style values that should use design tokens.
17. `vitest.config.mts`: `autoUpdate` rounds down. Ops/Infra 0.1.11 now asks for that, so the row
    is closed.
18. `ExerciseForm.tsx` (235) and `WorkoutForm.tsx` (350) set native `disabled` on the focused
    `Save`; a failed write does not move focus. The delete buttons in
    `DeleteExerciseSection.tsx` (108) and `DeleteWorkoutSection.tsx` (106) do the same while
    checking. Found by reading the code; not seen in a browser. Existing tests assert `disabled`,
    so the fix needs a Brief line first.
19. About 21 places in 14 test files fail a Dexie method, not the platform API
    (`spyOnStore` in `testing/rawIndexedDb.ts` does the latter). `AppShell.test.tsx` never calls
    `resetNavigation()`. Low priority: change them when a feature touches those tests.
21. `docs/architecture.md` had 544 lines (limit 300); now within it. Content moved to ADRs 0006-0010,
    the codemap, and the existing ADRs 0001 and 0002. The first pass dropped reasons and caveats;
    they were restored after a comparison with the old text. Left out on purpose: stale
    statements (`.env.example`, `autoUpdate`), status labels and a code snippet.
22. `README.md`, "Deployment", said the app is deployed on Vercel and that every pull request gets
    a preview. Done: it says the app is not deployed yet and that previews start once Vercel is
    linked. Not linked is inferred (no GitHub deployments, no `.vercel`); dashboard not seen.
23. The branch protection and rulesets APIs both answer 403 on this private repository, so nothing
    forces CI to pass before a merge. To do: the developer chooses GitHub Pro, a public repository
    or accepting it. Until it is decided, merge only with CI green.
24. `docs/architecture.md`, section 5, said the beep's oscillator starts in the user gesture; it is
    the `AudioContext` that is created or resumed there (ADR 0009).
25. `docs/architecture.md`, section 4.3: the `meta` list had become closed, without the session
    expiry notice (`lib/db/expireWorkoutSession.ts`), and did not say what is not built.
26. ADRs 0006-0010 had no confirmation line. Accepted: 0001-0005 have it, with no date.
27. `docs/architecture.md`, section 9, sent every deferred deviation to the backlog, but "tooling"
    rows stay here.
28. `docs/accessibility.md` described the Preview audit and the kept report as existing. Accepted:
    `docs/architecture.md`, sections 1 and 7, which state the design.
29. ADR 0001 says `.env.example` lists no variables; stale since row 20 of the 0.1.33 run. It
    records what was decided.
30. ADR 0008 said a changed record shape always needs both migrations; ADR 0006, point 5, named only
    Next.js as what can break offline navigation.
31. "Closed" is not one of the decision values; row 17 is written "accept (closed)".
