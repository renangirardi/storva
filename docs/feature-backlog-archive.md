
- **workout-archive** — `done`
  Archive and unarchive workouts, so old ones stop piling up in Home's Start
  list.
- **session-progress-bar** — `done`
  A simple progress bar fixed at the top of the in-progress session screen that
  fills with colour as each set is marked done.
- **rest-timer-beep** — `done`
  A Web Audio beep generated in code when the countdown reaches zero in the foreground, unlocked
  by the Start tap; no vibration (Quest Brief criterion 6).
- **rest-timer-wake-lock** — `done`
  Keep the screen awake while the countdown runs, re-requested on return to the page, with a
  visible notice when unsupported or refused (Quest Brief criterion 7).
- **session-rest-read-only** — `done`
  Remove the in-session rest edit (rest is edited only in Edit exercise) and show the rest
  seconds as discreet italic text right next to "N of M sets done" in the exercise header.
- **rest-timer-bar-compact** — `done`
  Drop the exercise title from the rest timer bar and cut about 25% of its top and bottom
  padding, so the timer and Start take less height.
- **finish-keeps-rest-default** — `done`
  Finish stops writing the session's rest into the exercise's default rest, so the default
  changes only in Edit exercise (amends the Quest Brief's "Learn from the last session" rest
  rule and `workout-session` criteria 12-14 and 23; from `session-rest-read-only` question 2).
- **rest-timer-drop-exercise-name** — `done` (low priority)
  Remove `exerciseName` from the rest timer state (`lib/domain/restTimer.ts`, `restIdleState`):
  nothing reads it since `rest-timer-bar-compact` dropped the bar's title (Warden note 3).
- **muscle-group-management** — `done`
  Create, edit, delete and list muscle groups on their own screen, reached from
  `/settings`, seeded with eleven default groups; the list exercises pick their
  muscle groups from.
- **exercise-muscle-groups** — `done`
  Each exercise is linked to one or more muscle groups chosen from that list.
- **progress-dashboard** — `done`
  A `/progress` screen with how often the user trains, overall and per muscle group, over the
  last 4 weeks, as text and numbers. Slice 1 of the 2026-12-18 split.
- **progress-load-increase** — `done`
  Add each muscle group's average load increase, in %, to `/progress`, over the last 12 weeks,
  using an estimated one-rep max and `progress-dashboard`'s window mechanics and group-matching
  rules.
  Slice 2 of the 2026-12-18 split.
- **lighthouse-on-staged-deployment** — `done`
  At `/quest-ship`, run the Lighthouse accessibility audit on the staged production
  deployment's URL before promotion (`accessibility.yml` audits Previews only). First ship:
  check whether that URL is behind Deployment Protection (then Protection Bypass for
  Automation) and whether Vercel sends `deployment_status` for it (Ops/Infra Guild,
  `vercel-preset.md`, "Staged production deployments", Guilds 0.1.54).
- **intermittent-effect-tests** — `done` (high priority)
  Flush effects before asserting on them in `SessionScreen.progress-bar.test.tsx` and
  `DeleteExerciseSection.test.tsx`, which fail now and then and turned CI on `main` red on
  2026-12-21. Do it with `test-timezone-restore` (`docs/conformance.md`, rows 43-44).
- **test-timezone-restore** — `done` (low priority)
  Delivered in `intermittent-effect-tests` (`docs/features/intermittent-effect-tests.md`).
  Restore the time zone in `lib/domain/isSessionExpired.test.ts` to the zone resolved
  before each test instead of deleting `TZ`, which leaks a zone on Windows. Setup and
  teardown only; no assertion changes.
- **secondary-button-border-longhands** — `done`
  Move `secondaryButtonStyle` and `ExercisePicker`'s option style to border longhands, so a
  button that goes unavailable and back keeps its `borderStrong` outline (`SetsStepper`,
  `WorkoutForm` Add exercise, `ExercisePicker`, `RestTimerButton`). Escaped defect, see
  `process-gaps/2026-12-14-border-shorthand-with-unavailable-style.md`.
- **unreadable-exercise-at-finish** — `done`
  Finish and expiry save the session even when an exercise record fails its
  schema, skipping only that exercise's defaults.
- **unreadable-exercise-list** — `done`
  `/exercises` lists an exercise that can't be read as `Unreadable exercise` with
  Delete, and the screens that list exercises no longer crash on it. First step:
  rename `logUnreadableSession` to `logUnreadableRecord`.
- **unreadable-exercise-editing** — `done`
  The edit route shows an unreadable state with Delete, and a damaged exercise no longer
  breaks the name checks on save or the muscle group delete message. The edit form also opens
  when `muscleGroupIds` is a number or an object, and saves when it repeats an id.
- **unreadable-exercise-in-workouts** — `done`
  `/workouts`, the workout form and Start say `Unreadable exercise` instead of
  `Missing exercise` or a generic failure, and saving a workout refuses one.
- **unreadable-workout-list** — `done`
  `/workouts` lists a workout that can't be read as `Unreadable workout` with Delete, and no
  longer breaks. Home and the form's name check get readable workouts only, and a blocked exercise
  delete names the damaged workouts.
- **unreadable-workout-start** — `done`
  Home shows unreadable workouts with Delete and correct empty states. Start checks the workout
  again in its transaction and refuses an unreadable one.
- **unreadable-workout-editing** — `done`
  The edit route shows an unreadable state with Delete, and saving or archiving refuses a damaged
  workout. Creating and renaming no longer fail or clash because of a damaged record's name.
- **unreadable-session-records** — `done`
  History lists a session with an unknown status as `Unreadable workout`, and every unreadable
  workout there can be deleted, whatever its key. `/progress` counts them as skipped.
- **unreadable-muscle-group-records** — `done`
  `/settings/muscle-groups` lists a damaged group as `Unreadable muscle group` with Delete. It no
  longer breaks other screens or blocks adding and renaming, and `/progress` says it was left out.
- **data-export** — `done`
  Settings has a Backup section that downloads all data as one JSON file, checked with the
  validator `data-import` will use. Damaged records are listed before anything is left out.
- **data-import** — `done`
  The Backup section imports a backup file: it checks the file, asks with the counts now and in the
  file, then replaces all data in one transaction or changes nothing. Export and import exclude each
  other. Completes Quest Brief criterion 4.
- **export-reminder** — `done`
  Home reminds when a workout was finished after the last export and that export is 14 days old (3
  when storage is not persistent), or when there was never one. `Later` puts it off for 3 days.
- **focus-on-unavailable-controls** — `done`
  A button keeps focus while its save or delete runs (`aria-disabled` and a guard instead of
  `disabled`), also in the confirm dialog; the look doesn't change. Fixes the unstable
  `HomeUnreadableWorkouts.inProgress.test.tsx`.
- **database-close-handling** — `done`
  When the browser closes the database, for example when site data is cleared, a blocking screen
  says so and offers `Reload`, instead of a silent reopen as an empty app or an endless "Loading...".
- **effect-flush-other-tests** — `done`
  Delivered in `load-sensitive-tests`: its three test files wait for the dialog to close or for
  focus.
- **home-loading-wait-in-tests** — `done`
  Delivered in `load-sensitive-tests`: `HomeUnreadableWorkouts.inProgress.test.tsx` waits up to 4 s.
- **load-sensitive-tests** — `done`
  36 tests that could check the screen before React had finished now wait for it, and
  `BackupSection.lock.test.tsx` waits for the export to end, so CI stops failing now and then.
- **update-banner-focus-clearance** — `done`
  The update banner no longer covers the focused control: the page reserves the banner's measured
  height, and scrolls once if the banner arrives over the control in use.
- **pre-commit-lint-format** — `done`
  A pre-commit hook refuses staged files that fail ESLint or Prettier and says how to fix them, and
  `npm run check:ci` runs every CI-blocking command that can run locally.
