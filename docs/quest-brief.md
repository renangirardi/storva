# Quest Brief

## Title
storva — a personal, offline gym workout tracker (a satirical nod to Strava).

## Type
`web-app`

Single-user, no login. Delivered as a Progressive Web App (PWA) installed
from Chrome on the developer's Android phone. This matches the
`questType: "web-app"` already fixed in `.guildhall-lock.json`, so there is
no `type` conflict.

## Problem / motivation
The developer trains at their condominium gym and has nothing to plan
workouts or record them while training. They want their own workouts on
their phone: tick off exercises as they go, adjust load, reps or time on
the spot, time rest intervals, and look back at past sessions. All of
this has to work with no internet connection and without depending on
any external service.

## Scope
storva is an installable, offline-first PWA for one person that covers
the whole loop of a gym session:
- **Plan.** Maintain a personal library of exercises, and of workouts
  built from those exercises. Each exercise is measured in one of two
  ways:
  - **load-based**: load in kilograms plus reps per set (for example
    bench press);
  - **duration-based**: time per set (for example running).

  Each exercise carries one set of default values (rest time, plus
  either load and reps or duration). The defaults are held on the
  exercise itself, are shared by every workout that uses it, and
  pre-fill each session.
- **Train.** Start a workout and work through it set by set, marking
  sets and exercises as done. Each set starts from the exercise's
  defaults and can be changed for that set alone: load and reps for a
  load-based exercise (for example 10 kg, 10 kg, then 12 kg on the third
  set), or duration for a duration-based one. Rest time is changed in
  the exercise's edit screen, not during the session. A rest timer beeps
  when the interval ends and keeps the screen awake while it runs.

  *Amended at the `session-rest-read-only` Herald Checkpoint by the
  developer's decision; it read "Rest time can also be changed during
  the session".*
- **Learn from the last session.** When a workout is finished, each
  exercise's defaults are updated from the sets marked done in that
  session. Load, reps and duration only ever go up:
  - **load-based exercises**: the session result is the heaviest done
    set, with its own reps (if several done sets share that load, the
    highest reps among them). A heavier load than the current default
    replaces both load and reps. An equal load keeps the load and takes
    the higher of the two reps values. A lighter load changes nothing;
  - **duration-based exercises**: the longer of the current default and
    the longest done duration;
  - **rest time**: not changed by finishing, except to repair a stored
    value that fails validation; it changes only in the exercise's edit
    screen.

  *Amended at the `workout-session` Herald Checkpoint (`/quest-forge
  workout-session`) by the developer's decision. This replaces "the highest
  load and the highest reps across the sets" and "the longest duration
  across the sets". See `docs/features/workout-session.md`, Open questions
  1 and 2. The rest time bullet was amended at the `finish-keeps-rest-default`
  Herald Checkpoint; it read "the value used in the session".*
- **Review.** Every finished session is saved to a history that shows
  what was actually done, set by set: load and reps, or duration.
- **Keep.** All data stays on the device. The app asks the browser for
  persistent storage (`navigator.storage.persist()`) so that Chrome does
  not evict its data. The developer can also export all data to a JSON
  file and import it back, as a backup and as the way to move to a new
  phone. Importing replaces all existing data, after an explicit
  confirmation; it never merges. Loremaster decides the details of how
  storage works, including whether to add an optional reminder to
  export.
- **Look.** The app should feel inviting and friendly, not harsh or stiff.
  This is the visual-identity reason for moving away from the UX/Frontend
  Guild's default palette (annex `default-tokens.md`, "Deviation"): the
  app stays dark-only, uses warm greys instead of cool ones, a deep orange
  primary, and one accent colour per area (Workouts, Exercises, History,
  Progress, Settings), every pair used meeting WCAG AA. The values live in
  `styles/tokens.ts`; see `docs/features/ui-palette-refresh.md`.
  *Added at the `ui-visual-refresh` Herald Checkpoint (`/quest-forge
  ui-visual-refresh`, Herald, 2026-12-05) by the developer's decision, in
  their words: "more inviting and friendly; today it is harsh/stiff". It
  replaces no earlier wording: the Brief stated no visual identity, so
  the Guild defaults applied. Progress was added to the list of areas at
  the `progress-dashboard` Herald Checkpoint (`/quest-forge
  progress-dashboard`, Herald, 2026-12-18) by the developer's decision
  ("We need a new colour for Progress", translated); the list read
  "(Workouts, Exercises, History, Settings)". See
  `docs/features/progress-dashboard.md`, Open question 4.*

The app is hosted on Vercel only so it can be installed and updated.
After installation, every capability above works fully offline. New
versions arrive the next time the phone is online; the developer has
accepted this.

Feature-level detail for each capability lives in
`docs/feature-backlog.md`, and later in `docs/features/<slug>.md`.

## Out of scope
Non-goals the developer stated (deliberate choices, not deferrals):
- No user accounts, login, or authentication of any kind.
- No cloud sync or server-side storage. There is no backend.
- No support for more than one user.
- No integration or data exchange with other apps or services (for
  example Strava, Google Fit, or wearables).

Left out of v1 by the developer (may be revisited in a later iteration):
- Charts, graphs, or other graphical visualizations of the history. Progress
  shown as text and numbers only is in scope (`progress-dashboard`).
  *Amended at the `progress-dashboard` Herald Checkpoint (`/quest-forge
  progress-dashboard`, Herald, 2026-12-18) by the developer's decision; it
  read "Charts, graphs, or progress visualizations of the history".*
- Gamification (streaks, badges, points, and similar).
- Notifications, including push notifications and system notifications
  for the rest timer.
- Vibration when the rest timer ends. A beep is the only signal.
- Rest timer running or beeping while the app is in the background or
  the phone is locked. The timer only has to work in the foreground.
- Load units other than kilograms.
- Merging imported data with existing data. Import always replaces
  everything, after confirmation.
- Updates delivered while offline. A new version is picked up only the
  next time the phone is online.

Constraint-driven exclusions:
- No native Android app (APK or Play Store). The app is a PWA running in
  Chrome on Android.
- No support commitment for browsers other than Chrome on Android, or for
  desktop or iOS usage. They may happen to work, but are not verified.

## Acceptance criteria
App-level criteria only. Feature-level criteria belong in each Feature
Brief.

1. The app is served over HTTPS from Vercel and can be installed to the
   Android home screen through Chrome's "Install app" / "Add to Home
   screen" flow. Once installed, it launches from the home-screen icon in
   its own window, without the browser address bar.
2. After it has been installed and opened once online, the app runs with
   the phone in **airplane mode** for a full end-to-end pass, with no
   errors and no "offline" or network-failure screens. The pass consists
   of:
   1. create, edit and delete one load-based exercise and one
      duration-based exercise;
   2. create, edit and delete a workout made of exercises;
   3. using a workout that contains both exercises from step 1 (default
      load 10 kg):
      - do the load-based exercise as three sets at 10, 10 and 12 kg,
        with different reps on at least one set;
      - do the duration-based exercise as sets with differing durations;
      - before starting, change one exercise's rest time in its edit
        screen (amended at the `session-rest-read-only` Herald Checkpoint);
      - mark sets and exercises as done along the way;
   4. run the rest timer to completion;
   5. finish the workout and see it in the history, set by set, with the
      load, reps and durations actually used;
   6. start a new session with the same workout and check that it opens
      pre-filled with:
      - 12 kg as the load-based exercise's default load;
      - the reps done in the 12 kg set from step 3 as its default reps;
      - the longer of the duration-based exercise's previous default and
        the longest duration from step 3 as its default;
      - the rest time changed in step 3;

      *(Step 6 was amended at the `workout-session` Herald Checkpoint by
      the developer's decision. It previously expected "the highest reps
      from step 3" and "the longest duration from step 3". This assumes
      every set in step 3 is marked done.)*
   7. export all data to a JSON file.
3. Data survives restarts. Exercises, workouts and history entered in
   criterion 2 are still present after the app is closed and the phone is
   restarted, still in airplane mode.
4. Export and import round-trip. After step 7 of criterion 2, either clear
   the app's site data in Chrome or install the app on a different
   Android device, then import the exported JSON file while in airplane
   mode. Every exercise, workout and history entry from before the export
   is present again with the same values.
5. The app's data is stored as persistent storage. On the installed app,
   `navigator.storage.persisted()` returns `true`, which can be checked in
   Chrome DevTools' console via remote debugging.
6. When the rest timer reaches zero, the device plays an audible beep and
   does not vibrate.
7. While the rest timer is running, the phone's screen does not turn off
   by itself, even when the countdown is longer than the device's
   configured screen-timeout.
8. The app never makes a network request to any service other than its
   own Vercel origin, and makes none at all while offline. This can be
   checked in Chrome DevTools' Network panel via remote debugging.
9. The app has no login screen, no account creation, and no prompt for
   any personal or credential data.
10. All UI text is in English, per the Code Style Guild's "Language"
    rule. An invalid data entry (for example a non-numeric load or a
    negative duration) or a malformed import file is rejected with a
    visible message rather than saved silently, per the Security Guild's
    input-validation rule.

## Open questions / assumptions
Settled at Herald's Checkpoint and reflected above:
- UI text is in English.
- "Repeticao" in the developer's example means a set, and load and reps
  are tracked per set.
- Exercises are either load-based or duration-based.
- Defaults live on the exercise globally and are updated when a workout
  is finished, from the sets marked done. Load and reps come from the
  heaviest done set, duration from the longest, and they only ever go up.
  Rest is not changed by finishing, except to repair a stored value that
  fails validation; it changes only in the exercise's edit screen.
  (Amended at the `workout-session` Herald Checkpoint; originally
  "highest load, highest reps, longest duration, and the rest time used".
  The rest sentence was amended at the `finish-keeps-rest-default` Herald
  Checkpoint; it read "Rest takes the value used".)
- Import replaces all data after confirmation.
- Load is in kilograms only.
- The rest timer only has to work in the foreground.
- The app requests persistent storage, with export/import as the backup.
- Updates arrive only when the phone is online.

1. **Reps rule, highest taken independently (for `/quest-forge`).** The
   Brief applies "highest" to reps independently of load. With sets of
   10 kg x 10 reps, 10 kg x 10 reps and 12 kg x 8 reps, the new defaults
   become 12 kg and 10 reps, a combination never actually performed.
   The alternative is to take the reps from the heaviest set
   (12 kg x 8). **Resolved** at the `workout-session` Herald Checkpoint:
   the developer chose reps from the heaviest done set (12 kg x 8), with
   defaults that only go up. Scope and criterion 2, step 6 were amended to
   match.
2. **Persistence grant (for Loremaster).** Chrome decides whether to
   grant persistent storage, and usually grants it to installed PWAs.
   Criterion 5 assumes it does on the developer's device. If Chrome
   denies it, export/import remains the only protection, and Loremaster
   should decide how the app reacts (for example by showing a warning or
   an export reminder).
3. **`type`.** There is no conflict: `web-app` (PWA) is consistent with
   both the lock file and the developer's confirmed answer.
