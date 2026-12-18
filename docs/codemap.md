# Codemap

> Index of the codebase, not documentation of it: the code is the source of truth.
> Updated 2026-12-18 by Artificer (progress-load-increase).

## Modules
| Path | Responsibility | Depends on |
|---|---|---|
| `lib/domain/` | Holds the record schemas with their pure rules | — |
| `lib/platform/` | Wraps browser APIs: storage, SW, log, audio, wake lock | `lib/domain/` |
| `lib/db/` | Reads and writes the on-device database | `lib/domain/`, `lib/platform/` |
| `styles/` | Defines design tokens, shared control styles and feature layout styles | — |
| `hooks/` | Bridges `lib` to React | `lib/db/`, `lib/domain/`, `lib/platform/` |
| `components/` | Renders the UI | `hooks/`, `lib/db/`, `lib/domain/`, `lib/platform/`, `styles/` |
| `app/` | Defines the static routes | `components/`, `styles/`, `lib/platform/` (`sw.ts`) |
| `testing/` | Test fixtures | `components/`, `hooks/`, `lib/db/`, `lib/domain/`, `lib/platform/` |

## Features
Main files only; flat folders `components/` (83 source files), `lib/domain/` (62), `lib/db/` (45).
- `pwa-offline-shell` — `components/{AppShell,UpdateBanner,DatabaseBlockedMessage}.tsx`,
  `components/{StorageStatusSection,PersistenceWarning}.tsx`,
  `lib/domain/{shouldShowUpdateBanner,storagePersistenceState}.ts`,
  `lib/db/{openStorvaDatabase,classifyDatabaseOpenError,saveStoragePersistence}.ts`
- `exercise-management` — `components/{ExerciseList,ExerciseForm,ExerciseListItem}.tsx`,
  `components/{NewExerciseScreen,EditExerciseScreen,DeleteExerciseSection}.tsx`,
  `lib/domain/{exercise,validateExerciseForm,exerciseDeleteBlockers}.ts`,
  `lib/db/{create,update,delete}Exercise.ts`, `lib/db/listExercises.ts`
- `exercise-muscle-groups` — `components/{MuscleGroupPicker,ExerciseMuscleGroupBadges}.tsx`,
  `lib/domain/exerciseMuscleGroups.ts`, `lib/db/find*MuscleGroup*.ts`
- `workout-management` — `components/{WorkoutList,WorkoutForm,WorkoutItemRow,ExercisePicker}.tsx`,
  `components/{NewWorkoutScreen,EditWorkoutScreen,DeleteWorkoutSection}.tsx`,
  `lib/domain/{workout,validateWorkoutForm,workoutFormItems}.ts`,
  `lib/db/{create,update,delete}Workout.ts`, `lib/db/listWorkouts.ts`
- `workout-archive` — `components/useArchiveWorkout.tsx` (archive state, button and alert),
  `components/WorkoutActionsSection.tsx` (edit screen: archived note, alerts and the shared
  Archive/Delete action row, slotted into `DeleteWorkoutSection`),
  `components/NoStartableWorkouts.tsx` (Home, none to start), `lib/db/setWorkoutArchived.ts`,
  `isWorkoutArchived` and `archivedAt` in `lib/domain/workout.ts`; filters in
  `components/StartWorkoutSection.tsx` and `components/WorkoutList.tsx`; `archive` and `unarchive`
  icons in `components/Icon.tsx` (twenty names); `archiveButtonStyle` and `actionRowStyle` in
  `styles/controls.ts`
- `workout-session` — `components/HomeSessionSection.tsx`, `components/StartWorkoutSection.tsx`,
  `components/SessionScreen.tsx`, `components/SessionEditorView.tsx`,
  `components/SessionEditorActions.tsx` (Finish, discard, dialog), `hooks/useFinishFlow.ts`,
  `components/SessionSetRow.tsx`, `components/UnreadableSessionSections.tsx`,
  `lib/domain/workoutSession.ts`, `lib/domain/applySessionEdit.ts`,
  `lib/domain/computeUpdatedDefaults.ts`, `lib/domain/isSessionExpired.ts`,
  `lib/domain/findCurrentExerciseIndex.ts` (current exercise, `session-current-exercise-focus`),
  `lib/db/startWorkoutSession.ts`, `lib/db/createSessionEditor.ts`,
  `lib/db/finishWorkoutSession.ts`, `lib/db/expireWorkoutSession.ts`,
  `lib/db/finishSessionRecord.ts` (writes `finishedBy`, read by `workout-history`),
  `components/SessionExerciseList.tsx`, `components/SessionExerciseProgress.tsx`,
  `lib/db/createDraftAttempts.ts` (joins draft writes for `createSessionEditor.ts`)
- `ui-palette-refresh` — `styles/tokens.ts` (warm palette, `borderStrong`, one accent per area);
  `ui-icons-navigation` — `components/Icon.tsx`, `components/ScreenNav.tsx` (both shared), Home's
  nav in `app/page.tsx`; `iconNavLinkStyle` in `styles/controls.ts`
- `ui-icons-actions-lists` — `Icon` on action buttons and on the rows of
  `components/ExerciseList.tsx`, `components/WorkoutList.tsx`, `components/HistoryListItem.tsx`;
  `iconNameLineStyle` in `styles/controls.ts`; `session-edit-sets-on-demand` —
  `components/SessionSetValues.tsx` (set value and pencil, used by `components/SessionSetRow.tsx`),
  `components/SessionLoadFields.tsx`, `components/SessionDurationField.tsx`,
  `hooks/useOnDemandFields.ts`, `lib/domain/onDemandFields.ts`, `lib/platform/revealField.ts`
  (`revealAndFocus`, used by `components/SessionEditorView.tsx`); `formatSetValue` from
  `lib/domain/formatHistoryEntry.ts`; `iconButtonStyle` in `styles/controls.ts`
- `session-set-row-icons` — `components/SessionSetDone.tsx` (the `Done` icon checkbox, on the set
  value line in `components/SessionSetValues.tsx`); `done` icon in `components/Icon.tsx`;
  `iconToggleStyle` and `iconToggleColor` in `styles/controls.ts`; `session-progress-bar` —
  `components/SessionProgressBar.tsx` (sticky band, rendered first by
  `components/SessionEditorView.tsx`, which also sets `scroll-padding-top` on the document root
  while shown), `lib/domain/sessionSetProgress.ts`; `session-exercise-actions-icons` —
  `components/SessionExerciseActions.tsx` (`Add set`, `Remove last set` and the done toggle with
  leading icons, used by `components/SessionExerciseSection.tsx`); `remove` icon in
  `components/Icon.tsx` (fifteen names); `sessionActionStyle` in `styles/controls.ts`
- `home-title-refresh` — `components/HomeTitle.tsx` (Home's `h1`: brand mark tile and wordmark, used
  by `app/page.tsx`); `brand` icon in `components/Icon.tsx` (sixteen names);
  `workout-form-item-actions-icons` — `components/WorkoutItemActions.tsx` (icon-only `Move up`,
  `Move down`, `Remove` buttons, used by `components/WorkoutItemRow.tsx`); `moveUp`, `moveDown`
  icons in `components/Icon.tsx` (eighteen names)
- `session-rest-read-only` — read-only `Rest <n>s` (`formatSessionRest` in
  `lib/domain/formatRestSeconds.ts`) on the line of `components/SessionExerciseProgress.tsx`;
  replaces `session-edit-rest-on-demand` (no `SessionRestValue`, `rest` field kind or `restFields`);
  `storeRestSec` and the `secondLoad` helpers in `testing/sessionFixtures.ts`;
  `session-scroll-to-next-exercise` — `hooks/useScrollToNextExercise.ts`,
  `lib/domain/sessionScrollTarget.ts`, `lib/platform/preferredScrollBehavior.ts`;
  `lib/db/editWorkoutSession.ts` `storeSessionEdit` reports what `act` stored
- `home-workout-exercise-count` — `lib/domain/formatExerciseCount.ts` (row count line) in
  `components/{StartWorkoutSection,WorkoutList}.tsx`; `workouts-exercise-badges` —
  `components/WorkoutExerciseBadges.tsx` (`/workouts` row badges, used by
  `components/WorkoutList.tsx`); `badgeStyle`, `missingBadgeStyle` in `styles/controls.ts`
- `workout-history` — `components/{HistoryList,HistoryListItem,HistoryEntryScreen}.tsx`,
  `components/{HistorySessionDetail,HistoryExerciseSection,HistoryDeletedNotice}.tsx`,
  `components/{DeleteHistoryEntrySection,UnreadableHistoryItem,UnreadableHistoryDetail}.tsx`,
  `hooks/{useHistoryEntries,useHistoryEntry,useHistoryEntryDelete,useHistoryDeletedNotice}.ts`,
  `lib/domain/{historyEntry,formatHistoryEntry}.ts`, `lib/db/{list,get,delete}HistoryEntr*.ts`;
  reads finished `workout_sessions` via `finishedSessionSchema` (`lib/domain/workoutSession.ts`);
  `components/WorkoutSavedLinks.tsx` adds `View in history` to `workout-session`'s summary
- `history-pagination` — `lib/domain/historyPages.ts` (page size 20, `page` parameter rules, slice,
  paths), `components/HistoryEntriesPage.tsx` (reads `?page=`, notice, focus after a pager link),
  `components/HistoryPager.tsx`, `components/HistoryLoading.tsx` (also the `Suspense` fallback in
  `app/history/page.tsx`); `forward` icon in `components/Icon.tsx` (nineteen names);
  `components/HistoryList.tsx` now only picks the state
- `rest-timer-countdown` — `components/RestTimerBar.tsx` (fixed bottom bar, rendered by
  `components/SessionEditorView.tsx`), `components/RestTimerButton.tsx`, `hooks/useRestTimer.ts`
  (state `idle`, `running`, `over`; `onStart`, `onEnd`), `lib/domain/restTimer.ts` (end time,
  remaining seconds, `m:ss`, `startRest`/`tickRest`/`isRestOverStale`; uses
  `findCurrentExerciseIndex`), `styles/restTimer.ts`; `monoFontFamily`, `scale.timer` in tokens;
  `rest-timer-beep` — `lib/platform/restBeeper.ts` (Web Audio), `hooks/useRestBeep.ts`,
  `shouldBeepAtEnd` in `lib/domain/restTimer.ts`; `onEnd` of `useRestTimer` gets `endsAt`;
  `rest-timer-wake-lock` — `lib/platform/screenWakeLock.ts`, `hooks/useWakeLock.ts`
- `progress-dashboard` — `components/ProgressScreen.tsx`, `components/ProgressGroupsSection.tsx`,
  `hooks/useTrainingFrequency.ts`, `lib/db/readTrainingFrequencyInputs.ts`,
  `lib/domain/trainingFrequency.ts` (rules, reused by `progress-load-increase`); `progress` icon in
  `components/Icon.tsx` (twenty-two names); `accentProgress` in `styles/tokens.ts`
- `progress-load-increase` — `components/ProgressLoadSection.tsx` (third `/progress` section),
  `lib/domain/loadIncrease.ts` (12-week estimated one-rep max change per group, texts);
  `isStartedWithin`, `compareGroupsByNameThenId` exported from `lib/domain/trainingFrequency.ts`;
  `load` added to `ProgressFigures` in `hooks/useTrainingFrequency.ts`
- `muscle-group-management` — `components/MuscleGroupsScreen.tsx` (rows, add, rename and delete
  parts beside it), `hooks/useMuscleGroupList.ts`, `lib/domain/muscleGroup.ts`,
  `lib/db/*MuscleGroup*.ts`, `lib/db/seedDefaultMuscleGroups.ts` (run by the `version(2)` `upgrade`
  and `populate` in `lib/db/storvaDatabase.ts`)
- (shared) — `components/ConfirmDialog.tsx`, `components/TextField.tsx`,
  `components/FieldError.tsx`, `components/ScreenNav.tsx` (also on `/settings`),
  `components/Icon.tsx` (decorative icons by role; the only `lucide-react` import),
  `components/MinutesSecondsField.tsx`, `lib/db/storvaDatabase.ts`,
  `lib/domain/{normalizeName,isNameTaken,resolveWorkoutItems}.ts`

## Entry points
- `app/layout.tsx` — root layout; mounts `components/AppShell.tsx` around every route
- `app/page.tsx` — `/`, home: start or resume a workout, storage warning
- `app/exercises/page.tsx` — `/exercises`; also `new/page.tsx`, `edit/page.tsx` (`?id=`)
- `app/workouts/page.tsx` — `/workouts`; also `new/page.tsx`, `edit/page.tsx` (`?id=`)
- `app/history/page.tsx` — `/history`, finished workouts (`?page=`); `entry/page.tsx` (`?id=`)
- `app/progress/page.tsx` — `/progress`: 4-week workouts by group, 12-week load increase
- `app/session/page.tsx` — `/session`, the workout in progress
- `app/settings/page.tsx` — `/settings`, link to muscle groups, storage status
- `app/settings/muscle-groups/page.tsx` — `/settings/muscle-groups`, add, rename, delete groups
- `app/not-found.tsx` — any unknown path
- `app/manifest.ts` — `/manifest.webmanifest`: standalone display, icons, colors from tokens
- `app/api/health/route.ts` — `/api/health`, for the uptime monitor
- `app/sw.ts` — service worker source, built by `serwist.config.mjs` into `public/sw.js`

## External boundaries
- `lib/db/storvaDatabase.ts` — IndexedDB schema (Dexie), opened by `openStorvaDatabase.ts`
- `hooks/useLiveQuery.ts`, `hooks/useSessionActivity.ts` — Dexie live queries
- `lib/platform/checkStoragePersistence.ts` — `navigator.storage`
- `lib/platform/createServiceWorkerUpdater.ts` — Service Worker API
- `lib/platform/screenWakeLock.ts` — `navigator.wakeLock` (Screen Wake Lock API)
- `app/sw.ts` — Cache API and same-origin fetches
- `components/Icon.tsx` — `lucide-react` icons, named imports only (the package's only importer)
