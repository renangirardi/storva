# Codemap

> Index of the codebase, not documentation of it: the code is the source of truth.
> Updated 2026-12-25 by Artificer (`/quest-forge update-banner-focus-clearance`).

## Modules
| Path | Responsibility | Depends on |
|---|---|---|
| `lib/domain/` | Holds the record schemas with their pure rules | — |
| `lib/platform/` | Wraps browser APIs: storage, SW, log, audio, wake lock, scroll | `lib/domain/` |
| `lib/db/` | Accesses the on-device database | `lib/{backup,domain,platform}/` |
| `lib/backup/` | Defines the backup file: format, building, checking, name | `lib/domain/` |
| `styles/` | Defines the visual styles, from tokens to shared controls | — |
| `hooks/` | Bridges `lib` to React | `lib/{backup,db,domain,platform}/` |
| `components/` | Renders the UI | `hooks/`, `lib/{backup,db,domain,platform}/`, `styles/` |
| `app/` | Defines the static routes | `components/`, `styles/`, `lib/platform/` (`sw.ts`) |
| `testing/` | Fixtures | `components/`, `hooks/`, `lib/{backup,db,domain,platform}/`, `styles/` |

## Features
Main files only. Flat folders over 20 files: `components/` (112), `lib/domain/` (67),
`lib/db/` (54), `hooks/` (51); `testing/` (44) holds shared test helpers, listed only when notable.
- `pwa-offline-shell`, `database-close-handling` — `components/{AppShell,UpdateBanner}.tsx`,
  `components/{DatabaseBlocked*,BlockedScreenButton,StorageStatusSection,PersistenceWarning}.tsx`,
  `lib/domain/{shouldShowUpdateBanner,storagePersistenceState}.ts`, `hooks/useDatabaseGuard.ts`,
  `lib/db/{openStorvaDatabase,watchForBrowserClose,classifyDatabaseOpenError,saveStorage*}.ts`;
  `hooks/useBottomBarClearance.ts`, `lib/platform/bottomBarClearance.ts` (also `RestTimerBar`)
- `data-export` — `components/{BackupSection,BackupDamageDialog}.tsx`, `hooks/useDataExport.ts`,
  `lib/backup/*.ts`, `lib/db/{readBackupRecords,saveLastExportAt}.ts`, `components/appVersion.ts`,
  `lib/platform/downloadFile.ts`; `hooks/useModalDialog.ts`, `components/ConfirmDialogDetails.tsx`
- `data-import` — `components/BackupImport{,Button,Dialog}.tsx`, `lib/platform/readFileText.ts`,
  `hooks/use{DataImport,ExportImportLock}.ts`, `lib/db/{readDeviceData,replaceAllData,dataTables}`
- `export-reminder` — `components/ExportReminder.tsx` (Home), `hooks/useExportReminder.ts`,
  `lib/domain/shouldShowExportReminder.ts`, `lib/db/*ExportReminder*.ts`
- `exercise-management` — `components/{ExerciseList,ExerciseForm,ExerciseListItem}.tsx`,
  `components/{NewExerciseScreen,EditExerciseScreen,DeleteExerciseSection}.tsx`,
  `lib/domain/{exercise,validateExerciseForm,exerciseDeleteBlockers}.ts`,
  `lib/db/{create,update,delete}Exercise.ts`, `lib/db/listExercises.ts`, `hooks/useExerciseList.ts`;
  unreadable: `lib/domain/classifyExerciseRecord.ts`, `components/ExerciseLibrary.tsx`,
  `components/UnreadableExercise{sSection,Item}.tsx`, `hooks/useUnreadableExerciseDelete.ts`;
  edit screen: `hooks/useExerciseEdit.ts`, `components/EditUnreadableExercise.tsx`
- `exercise-muscle-groups` — `components/{MuscleGroupPicker,ExerciseMuscleGroupBadges}.tsx`,
  `lib/domain/exerciseMuscleGroups.ts`, `lib/db/find*MuscleGroup*.ts`
- `workout-management` — `components/{WorkoutList,WorkoutForm,WorkoutItemRow,ExercisePicker}.tsx`,
  `components/{NewWorkoutScreen,EditWorkoutScreen,DeleteWorkoutSection}.tsx`, `hooks/useWorkout*`,
  `lib/domain/{workout,validateWorkoutForm,workoutFormItems,classifyWorkoutRecord}.ts`,
  `lib/db/{create,update,delete,get,list}Workout*.ts`, `lib/db/checkWorkoutExercises.ts`;
  `/workouts`: `components/{WorkoutLibrary,WorkoutRows,ArchivedWorkouts}.tsx`; unreadable:
  `components/{UnreadableWorkout{sSection,Item},HomeUnreadableWorkouts,EditUnreadableWorkout}.tsx`
  (`HomeUnreadableWorkouts` on Home), `hooks/useUnreadableWorkoutDelete.ts`
- `workout-archive` — `components/useArchiveWorkout.tsx` (archive state, button and alert),
  `components/WorkoutActionsSection.tsx` (edit screen: archived note, alerts and the shared
  Archive/Delete action row, slotted into `DeleteWorkoutSection`),
  `components/NoStartableWorkouts.tsx` (Home, none to start), `lib/db/setWorkoutArchived.ts`,
  `isWorkoutArchived` and `archivedAt` in `lib/domain/workout.ts`; archive icons; filters in
  `components/{StartWorkoutSection,WorkoutLibrary}.tsx`
- `workout-session` — `components/HomeSessionSection.tsx`, `components/StartWorkoutSection.tsx`,
  `components/SessionScreen.tsx`, `components/SessionEditorView.tsx`,
  `components/SessionEditorActions.tsx` (Finish, discard, dialog), `hooks/useFinishFlow.ts`,
  `components/SessionSetRow.tsx`, `components/UnreadableSessionSections.tsx`,
  `lib/domain/workoutSession.ts`, `lib/domain/applySessionEdit.ts`, `hooks/useFocusAfterDiscard.ts`,
  `lib/domain/{computeUpdatedDefaults,planEntryFinish,isSessionExpired}.ts`,
  `lib/domain/findCurrentExerciseIndex.ts` (current exercise, `session-current-exercise-focus`),
  `lib/db/startWorkoutSession.ts`, `lib/db/createSessionEditor.ts`, `hooks/useSessionEditor.ts`,
  `lib/db/finishWorkoutSession.ts`, `lib/db/expireWorkoutSession.ts`,
  `lib/db/finishSessionRecord.ts` (writes `finishedBy`; `finish-keeps-rest-default`),
  `components/SessionExerciseList.tsx`, `components/SessionExerciseProgress.tsx`,
  `lib/db/createDraftAttempts.ts` (joins draft writes for `createSessionEditor.ts`)
- `ui-palette-refresh` — `styles/tokens.ts` (warm palette, `borderStrong`, one accent per area)
- `ui-icons-navigation`, `ui-icons-actions-lists` — `components/{Icon,ScreenNav}.tsx` (both
  shared), Home's nav in `app/page.tsx`, `iconNavLinkStyle`; `Icon` on action buttons and on rows
  (`iconNameLineStyle`) of `components/{ExerciseList,WorkoutRows,HistoryListItem}.tsx`
- `session-edit-sets-on-demand` — `components/SessionSetValues.tsx` (set value and pencil, used by
  `components/SessionSetRow.tsx`), `components/Session{LoadFields,DurationField}.tsx`,
  `hooks/useOnDemandFields.ts`, `lib/domain/onDemandFields.ts`, `lib/platform/revealField.ts`
  (`revealAndFocus`, used by `components/SessionEditorView.tsx`); `iconButtonStyle` (styles),
  `formatSetValue` from `lib/domain/formatHistoryEntry.ts`
- `session-set-row-icons` — `components/SessionSetDone.tsx` (`Done` icon checkbox, on the value line
  of `components/SessionSetValues.tsx`); `iconToggleStyle`, `iconToggleColor` (styles)
- `session-progress-bar` — `components/SessionProgressBar.tsx` (sticky band, rendered first by
  `components/SessionEditorView.tsx`, which also sets `scroll-padding-top` on the document root
  while shown), `lib/domain/sessionSetProgress.ts`
- `session-exercise-actions-icons` — `components/SessionExerciseActions.tsx` (`Add set`,
  `Remove last set`, done; used by `components/SessionExerciseSection.tsx`); `sessionActionStyle`
- `home-title-refresh` — `components/HomeTitle.tsx` (Home's `h1`: mark and wordmark; `app/page.tsx`)
- `workout-form-item-actions-icons` — `components/WorkoutItemActions.tsx` (icon-only `Move up`,
  `Move down`, `Remove` buttons, used by `components/WorkoutItemRow.tsx`)
- `session-rest-read-only` — read-only `Rest <n>s` (`formatSessionRest` in
  `lib/domain/formatRestSeconds.ts`) on the line of `components/SessionExerciseProgress.tsx`
- `session-scroll-to-next-exercise` — `hooks/useScrollToNextExercise.ts`,
  `lib/domain/sessionScrollTarget.ts`, `lib/platform/preferredScrollBehavior.ts`;
  `lib/db/editWorkoutSession.ts` `storeSessionEdit` reports what `act` stored
- `home-workout-exercise-count` — `lib/domain/formatExerciseCount.ts` (`StartWorkoutSection`, rows)
- `workouts-exercise-badges` — `components/WorkoutExerciseBadges.tsx` (`/workouts` row badges, used
  by `components/WorkoutRows.tsx`); `badgeStyle`, `missingBadgeStyle` in `styles/controls.ts`
- `workout-history` — `components/{HistoryList,HistoryEntryRows,HistoryListItem}.tsx`,
  `components/History{EntryScreen,SessionDetail,ExerciseSection,DeletedNotice,RowDelete}.tsx`,
  `components/{DeleteHistoryEntrySection,UnreadableHistoryItem,UnreadableHistoryDetail}.tsx`,
  `hooks/useHistory{Entries,Entry,EntryDelete,DeletedNotice,Line,ListFocus}.ts`,
  `hooks/useReportUnmountWhileOpen.ts` (also for unreadable workouts), every session record not
  in progress: `lib/domain/{historyEntry,formatHistoryEntry}.ts`, `lib/db/*HistoryEntr*.ts`;
  `components/WorkoutSavedLinks.tsx` adds `View in history` to `workout-session`'s summary
- `history-pagination` — `lib/domain/historyPages.ts` (page size 20, `page` parameter rules, slice,
  paths), `components/HistoryEntriesPage.tsx` (reads `?page=`, notice, focus after a pager link),
  `components/{HistoryPager,HistoryLoading}.tsx` (latter: also the page's `Suspense` fallback)
- `rest-timer-countdown`, `rest-timer-bar-compact`, `rest-timer-drop-exercise-name` —
  `components/{RestTimerBar,RestTimerButton}.tsx` (fixed bottom bar, rendered by
  `components/SessionEditorView.tsx`), `hooks/useRestTimer.ts` (state `idle`, `running`, `over`),
  `lib/domain/restTimer.ts` (`startRest`/`tickRest`/`isRestOverStale`; uses
  `findCurrentExerciseIndex`), `styles/restTimer.ts`; `monoFontFamily`, `scale.timer` in tokens
- `rest-timer-beep`, `-wake-lock` — `lib/platform/{restBeeper,screenWakeLock}.ts`,
  `hooks/{useRestBeep,useWakeLock}.ts`, `shouldBeepAtEnd` in `lib/domain/restTimer.ts`
- `progress-dashboard` — `components/ProgressScreen.tsx`, `components/ProgressGroupsSection.tsx`,
  `hooks/useTrainingFrequency.ts`, `lib/db/readTrainingFrequencyInputs.ts`,
  `lib/domain/trainingFrequency.ts` (rules, reused by `progress-load-increase`); `progress` icon in
  `components/Icon.tsx`; `accentProgress` in `styles/tokens.ts`
- `progress-load-increase` — `components/ProgressLoadSection.tsx` (third `/progress` section),
  `lib/domain/loadIncrease.ts` (12-week estimated one-rep max change per group, texts);
  `isStartedWithin`, `compareGroupsByNameThenId` exported from `lib/domain/trainingFrequency.ts`;
  `load` added to `ProgressFigures` in `hooks/useTrainingFrequency.ts`
- `muscle-group-management` — `components/{MuscleGroupsScreen,MuscleGroupLibrary}.tsx`,
  `hooks/useMuscleGroupList.ts`, `lib/domain/muscleGroup.ts`, `lib/db/*MuscleGroup*.ts` (seeded by
  `seedDefaultMuscleGroups.ts`); unreadable: `lib/domain/classifyMuscleGroupRecord.ts`,
  `components/UnreadableMuscleGroup{sSection,Item}.tsx`, `hooks/useUnreadableMuscleGroupDelete.ts`
- (shared) — `components/{ConfirmDialog,TextField,FieldError,MinutesSecondsField,SaveButton}.tsx`,
  `components/ScreenNav.tsx` (also on `/settings`), `lib/db/storvaDatabase.ts`,
  `components/Icon.tsx` (decorative icons by role; the only `lucide-react` import),
  `hooks/{useLeaveScreen,useShownIdMemory,useMountedRef}.ts`,
  `lib/domain/{normalizeName,isNameTaken,resolveWorkoutItems}.ts`

## Entry points
- `app/layout.tsx` — root layout; mounts `components/AppShell.tsx` around every route
- `app/page.tsx` — `/`, home: start or resume a workout, storage warning, export reminder
- `app/exercises/page.tsx` — `/exercises`; also `new/page.tsx`, `edit/page.tsx` (`?id=`)
- `app/workouts/page.tsx` — `/workouts`; also `new/page.tsx`, `edit/page.tsx` (`?id=`)
- `app/history/page.tsx` — `/history`, finished workouts (`?page=`); `entry/page.tsx` (`?id=`)
- `app/progress/page.tsx` — `/progress`: 4-week workouts overall and by group, 12-week load increase
- `app/session/page.tsx` — `/session`, the workout in progress
- `app/settings/page.tsx` — `/settings`, muscle groups link, backup, storage status
- `app/settings/muscle-groups/page.tsx` — `/settings/muscle-groups`, add, rename, delete groups
- `app/manifest.ts` — `/manifest.webmanifest`: standalone display, icons, colors from tokens
- `app/api/health/route.ts` — `/api/health`, for monitoring; `app/not-found.tsx` — unknown paths
- `app/sw.ts` — service worker source, built by `serwist.config.mjs` into `public/sw.js`

## External boundaries
- `lib/db/storvaDatabase.ts` — Dexie schema; `openStorvaDatabase.ts`, `watchForBrowserClose.ts`
- `hooks/useLiveQuery.ts`, `hooks/useSessionActivity.ts` — Dexie live queries
- `lib/platform/checkStoragePersistence.ts` — `navigator.storage`; `downloadFile.ts`: download
- `lib/platform/createServiceWorkerUpdater.ts` — Service Worker API; `app/sw.ts`: Cache API, fetches
- `lib/platform/{screenWakeLock,restBeeper,bottomBarClearance}.ts` — wake lock, audio, resize
- `components/Icon.tsx` — `lucide-react` icons, named imports only (the package's only importer)
