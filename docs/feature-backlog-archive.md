# Feature backlog archive

Resolved (`done`) entries moved out of `docs/feature-backlog.md` to keep it under
its 150-line limit (AI/Agents Guild, "Size limits"). Not read by default.

## Entries

- **pwa-offline-shell** — `done`
  Make the app an installable PWA, served from Vercel, that runs fully
  offline in Chrome on Android and requests persistent storage so its
  data is not evicted. Every other feature depends on this foundation.
- **exercise-management** — `done`
  Create, edit, delete and list exercises. Each is either load-based
  (kg + reps) or duration-based (time), with global defaults (rest time
  plus load/reps or duration) that pre-fill every session using it.
- **workout-management** — `done`
  Create, edit, delete and list workouts, each built from exercises in
  the exercise library.
- **workout-session** — `done`
  Start a workout and work through it set by set, adjusting load/reps or
  duration per set and rest time per exercise. On finishing, each
  exercise's defaults move up (never down) to the heaviest done set with
  its reps, or the longest done duration, and take the rest time used.
- **workout-history** — `done`
  Save each finished session and list past sessions with what was
  actually done, set by set: load and reps, or duration.

The next nine entries are UI adjustments requested after manual testing
(2026-12-05). They come before every other `planned` entry, in the order
listed. The first three are slices of `ui-visual-refresh`, split at its
`/quest-forge` size check (2026-12-05); the others use their colours and
icons.

- **ui-palette-refresh** — `done`
  A warmer dark palette (warm greys, deep orange primary, one accent per area)
  on every screen. Absorbs `border-strong-token`: add `borderStrong` and use it
  for component boundaries in place of `textMuted`.
- **ui-icons-navigation** — `done`
  Add `lucide-react` (approved icon source) and a shared icon component with a
  pencil icon, and put icons on Home's main nav and on `ScreenNav` links.
- **ui-icons-actions-lists** — `done`
  Icons on action buttons (Start, Save, Add, Delete, Finish and the like) and
  on the exercise, workout and history list items.
- **session-current-exercise-focus** — `done`
  On the in-progress session screen, highlight the exercise being done (or the
  next one, when none is under way) and dim the exercises before and after it.
- **session-edit-sets-on-demand** — `done`
  Each set row on the session screen shows its values as plain text with a
  pencil button; the load/reps or minutes/seconds fields appear only once it
  is tapped. Slice of `session-edit-on-demand`, split at its `/quest-forge`
  size check (2026-12-06).
- **session-edit-rest-on-demand** — `done`
  The same for each exercise's rest: "Rest 90s" with a pencil until tapped.
  Slice of `session-edit-on-demand`, split at its size check (2026-12-06).
- **session-scroll-to-next-exercise** — `done`
  When an exercise is marked finished, scroll the session screen to the next
  exercise automatically. Finishing a set does not scroll.
- **home-workout-exercise-count** — `done`
  Home's workout options show the number of exercises (e.g. "5 exercises")
  instead of the text listing every exercise.
- **workouts-exercise-badges** — `done`
  `/workouts` shows each workout's exercises as tags/badges instead of plain
  text, so the list is easier to scan.
- **rest-timer-countdown** — `done`
  A bar fixed to the bottom of `/session` shows the current exercise's rest as `m:ss` with one
  Start/Stop button; the countdown runs from an end time and ends in "Rest over".
- **session-set-row-icons** — `done`
  On the in-progress session screen, each set row's Done becomes an icon button
  next to Edit, and both show their on/off state clearly (filled or outlined
  icon, or a background colour) so the user sees which is active.
- **session-exercise-actions-icons** — `done`
  On the in-progress session screen, Add set, Remove last set and Mark exercise
  done get icons and colours, like the other action buttons.
- **home-title-refresh** — `done`
  Home shows a more professional app title and drops the "Your personal,
  offline workout tracker." line.
- **workout-form-item-actions-icons** — `done`
  In the workout form (new and edit), each exercise's Move up, Move down and
  Remove become icon buttons styled like the other actions.
- **history-pagination** — `done`
  Paginate `/history`, so a long history isn't one very long screen.
