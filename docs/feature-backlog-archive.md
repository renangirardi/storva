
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
