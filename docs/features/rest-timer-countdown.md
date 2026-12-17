# Feature Brief: rest-timer-countdown

> Status: approved at Herald Checkpoint (2026-12-16); open questions at their defaults.

Written by Herald (Feature Brief Mode) during `/quest-forge rest-timer`. Herald's size check split
`rest-timer` into three slices; this file covers the first. The developer approved the split on
2026-12-16 and changed the control's placement, in their words (translated): "I want the start
button to always be visible on the screen, at the bottom. It can toggle between start and stop.
The time counter must show the rest seconds already defined on the current exercise. The style
of the seconds should be like a real stopwatch font."
Backlog entry: `docs/feature-backlog.md`, **rest-timer-countdown**.

## Title
Rest timer countdown: a bar fixed to the bottom of the in-progress session screen shows the
current exercise's rest as a stopwatch-style `m:ss`, with one button that toggles between
`Start rest` and `Stop rest`, and shows "Rest over" when the countdown reaches zero.

## Context
The Quest Brief's "Train" scope says "time rest intervals", and app-level criterion 2.4 says "run
the rest timer to completion". This slice delivers the countdown itself; the beep (criterion 6)
and the screen staying awake (criterion 7) are the next two slices, built on this bar.
ADR 0009 fixes the structure: the timer keeps an end time, and the remaining time is the pure
function `endsAt - now` in `/lib`.

**What exists today:**
- `/session` renders `SessionEditorView` only while a readable in-progress session is shown. It
  renders the `h1`, `SessionExerciseList` (one section per entry), `Finish workout` and the
  discard button. The summary, loading, "no workout in progress" and unreadable states are
  rendered by `SessionScreen` without `SessionEditorView`.
- Each entry has a stored `restSec`: a whole number from 0 to 1800 (`defaultRestSecSchema`,
  `lib/domain/exercise.ts`). It is shown as `Rest <n>s` and edited behind a pencil
  (`session-edit-rest-on-demand`); a typed value is a draft until the field is left (ADR 0005).
- The current exercise is `findCurrentExerciseIndex(session.exercises)`: the first entry whose
  own `done` flag is false, or `-1` when every entry is done (`session-current-exercise-focus`).
- `useScrollToNextExercise` scrolls the new current section with `block: "start"` and
  `Finish workout` with `block: "nearest"`. Nothing is fixed to the top or bottom of `/session`
  today; the update banner (sticky, bottom) is hidden while a session is in progress
  (`shouldShowUpdateBanner`).
- `typography` in `styles/tokens.ts` has one sans-serif family and a scale up to 24 px.
  `unavailableButtonStyle` with `aria-disabled` is the pattern for an unavailable button.

**Modules this likely touches** (`docs/codemap.md`): one new file in `lib/domain/` (suggested
`restTimer.ts`), one new hook in `hooks/` (suggested `useRestTimer.ts`), one new component
(suggested `components/RestTimerBar.tsx`), `components/SessionEditorView.tsx`,
`components/Icon.tsx` (up to two icon names from `lucide-react`, already a dependency),
`styles/tokens.ts` (a monospace family and a timer size), possibly `styles/controls.ts`,
`styles/tokens.test.ts`, `docs/accessibility.md` and `docs/codemap.md`.

## Scope
1. **Domain rules** (`lib/domain/`, pure, no state, `now` passed in as epoch milliseconds):
   - `endsAt = now + restSec * 1000`, computed when Start is pressed.
   - Remaining whole seconds = `ceil((endsAt - now) / 1000)`, clamped to `0 .. restSec` of the
     run. So it shows the full rest at the press and `0:00` exactly at `endsAt`.
   - Format `m:ss`: minutes without padding, seconds always two digits (`0` → `0:00`, `45` →
     `0:45`, `90` → `1:30`, `1800` → `30:00`).
   - The bar's idle state from the stored exercises: `ready` (current exercise with
     `restSec > 0`: its `exerciseId`, name and `restSec`), `no-rest` (current exercise with
     `restSec` 0) or `all-done` (index `-1`). It reuses `findCurrentExerciseIndex`; it defines no
     other "current" rule.
2. **The bar.** `SessionEditorView` renders one bar, a `group` named `Rest timer` (not a
   `region` landmark, so screen-wide landmark counts in existing tests hold), fixed to the
   bottom of the viewport (`position: fixed`, `bottom: 0`, full width), whenever it renders, in
   every timer state. No other session state shows it. It holds, in this order:
   - a label line (`typography.scale.sm`): `Rest for <exercise name>`, `No rest for <exercise
     name>` or `All exercises done`; while running or after the end, the exercise the run was
     started for;
   - the time display, an element with `role="timer"`: `m:ss` in the stopwatch style (item 7);
   - one button, the same element in every state, so focus stays on it when its label changes.
3. **Idle.** The display shows the current exercise's stored `restSec` as `m:ss` in
   `colors.textMuted`; the button reads `Start rest` (`primaryButtonStyle`, leading icon). It
   follows the stored record: when the current exercise changes, or its stored `restSec` changes,
   the display and label change with it. Drafts never count: a typed rest shows only once it is
   stored. With `no-rest` or `all-done`, the display shows `0:00`, and `Start rest` is
   unavailable (`aria-disabled="true"`, `unavailableButtonStyle`); pressing it does nothing.
4. **Running.** Pressing `Start rest` computes `endsAt` from the current exercise's stored
   `restSec` at that moment and records that exercise. The button reads `Stop rest`
   (`secondaryButtonStyle`, leading icon); the display, in `colors.text`, shows the remaining
   time. It is recomputed from `endsAt` and the injected clock at least every 250 ms while
   running, and at once when the page becomes visible again (`visibilitychange`). Changes to the
   stored record during a run (a new rest value, a new current exercise, every exercise done)
   change neither `endsAt` nor the label. `Stop rest` cancels the run and returns to idle (item 3).
5. **Rest over.** When the remaining time reaches 0, the run ends once: the display shows `0:00`
   in `colors.accentWorkouts`, the label line keeps the exercise name, a `Rest over` text shows
   in the bar, and the button reads `Start rest` again (available or not by item 3's rule). Rest
   over stays until `Start rest` is pressed or the current exercise changes; either returns to
   idle (and Start begins a new run). The polite live region of the bar (`role="status"`,
   present from mount and empty otherwise) holds `Rest over`, so it is announced once; the
   seconds are never announced.
6. **Lifecycle, no data.** Nothing is stored: no new field, no write, no schema change. When
   `SessionEditorView` unmounts (Finish to the summary, Discard, leaving `/session`, the session
   ending elsewhere or expiring), the run ends without a trace and its interval is cleared. A
   reload starts idle. No interval runs while idle or after Rest over.
7. **Stopwatch style.** The digits use a new `typography.monoFontFamily` token, a system
   monospace stack (`ui-monospace, "Roboto Mono", "Droid Sans Mono", "SF Mono", Menlo,
   Consolas, monospace`), with `font-variant-numeric: tabular-nums`, and a new
   `typography.scale.timer` of `[40, 48]`. No font file is added (Open question 4).
8. **Layout.** The bar has `colors.surface` background, a 1px `colors.borderStrong` top edge (it
   floats over content, as `UpdateBanner` does), padding `spacing.sm`, plus
   `env(safe-area-inset-bottom)` at the bottom. Its height comes from one exported constant. While
   the bar is mounted: the content of `SessionEditorView` ends with bottom padding equal to that
   height plus the safe area, so `Discard workout` can scroll fully above the bar; and the
   document's `scroll-padding-bottom` equals the same value, so a focused control and the
   `block: "nearest"` scroll to `Finish workout` stop above the bar instead of under it. Both are
   removed on unmount. The button is at least `sizing.touchTarget` square. At 320 px wide,
   `30:00` and `Stop rest` fit on one line with no horizontal scroll.
9. **Contract for the next slices.** The hook exposes the state (`idle`, `running` with
   `endsAt`, `over`), and accepts two optional callbacks: `onStart`, called synchronously inside
   the Start press handler (so `rest-timer-beep` can unlock audio in the same gesture), and
   `onEnd`, called once when a run reaches zero. `running` ends on Stop, end and unmount
   (`rest-timer-wake-lock` holds its lock exactly while `running`). The bar has room below the
   button row for a one-line notice, which `rest-timer-wake-lock` uses; this slice shows none.
10. **Documentation.** `docs/accessibility.md` gets a `PENDING` manual spot-check row; the token
    contrast notes list any new pair; `docs/codemap.md` lists the new files.

## Out of scope
- `rest-timer-beep` (`planned`): any sound at zero, the `AudioContext`, and whether a run that
  ended while the page was hidden beeps on return. This slice only calls `onEnd`.
- `rest-timer-wake-lock` (`planned`): the Screen Wake Lock and its notice. This slice only
  exposes `running` and leaves room for the notice.
- Starting the timer automatically when a set is marked done (developer's choice: not in v1).
- Surviving a reload or tab discard: nothing is persisted (developer's choice: not in v1).
- A Start button in each exercise section, more than one timer, pause and resume, adding or
  removing time from the bar, and editing `restSec` from the bar. The rest is still edited in its
  section (`session-edit-rest-on-demand`).
- Running, beeping or notifying in the background or with the phone locked (Quest Brief, "Out
  of scope"); vibration of any kind.
- Any change to `findCurrentExerciseIndex`, the section styles, the scroll-to-next rules, or any
  accessible name outside the bar.
- `session-progress-bar` (`planned`) owns the top of `/session`; this slice owns only the bottom.
- A self-hosted or downloaded font.

## Acceptance criteria
Tests render `SessionScreen` against a real database with Push day (Bench press, `restSec` 90,
then Running, `restSec` 60), with an injected clock and fake timers.

1. **Domain rules.** `endsAt` for `now` 1 000 000 and `restSec` 90 is 1 090 000. Remaining
   seconds for that run: 90 at `now` 1 000 000 and at 1 000 001; 89 at 1 001 000; 1 at
   1 089 999; 0 at 1 090 000 and at 2 000 000; 90 (not more) at 0. Format gives `0:00`, `0:05`,
   `0:45`, `1:30`, `10:00`, `30:00` for 0, 5, 45, 90, 600, 1800. Idle state: Bench press current
   → `ready` with 90; Bench press done → `ready` with Running and 60; current entry with
   `restSec` 0 → `no-rest`; every entry done, or no entries → `all-done`. No input is changed.
   *(test)*
2. **Always shown, idle follows the current exercise.** Before any action, the `Rest timer`
   group shows `Rest for Bench press`, a `timer` with `1:30`, and an available `Start rest`
   button. After `Mark exercise done, Bench press` it shows `Rest for Running` and `1:00`
   without any press. Storing Running's rest as 120 (type, leave the field) shows `2:00`;
   typing 150 without leaving still shows `2:00`. With Running's rest stored as 0, it shows
   `No rest for Running`, `0:00` and `Start rest` with `aria-disabled="true"`; with every entry
   done, `All exercises done`, `0:00` and the same unavailable button. Pressing an unavailable
   button changes nothing. The group is not rendered on the summary, the "no workout in
   progress" state or the unreadable state. *(test)*
3. **Counts down from an end time.** Pressing `Start rest` with Bench press current at clock
   1 000 000: the button reads `Stop rest` and still has focus; the timer shows `1:30`, then
   `1:29` by 1 001 250, `0:29` by 1 061 250. Storing Bench press's rest as 120, or marking it
   done, during the run changes neither the time nor `Rest for Bench press`. Advancing the clock
   to 1 100 000 without timer ticks and dispatching `visibilitychange` (visible) shows the Rest
   over state at once. Setting the clock back to 0 mid-run shows no more than `1:30`; no value
   below `0:00` is ever shown. *(test)*
4. **Stop and Rest over.** `Stop rest` at 1 010 000 returns to idle: `Start rest`, `1:30`. A run
   left to 1 090 000 shows `0:00`, `Rest over`, and `Start rest`; the `status` region's text is
   `Rest over`, set once; `onEnd` is called once. At 1 690 000 it still shows `Rest over`.
   `Start rest` then begins a new run from the current stored rest. Marking Bench press done
   while Rest over shows clears it to idle with `Rest for Running` and `1:00`. No interval is
   pending while idle or after Rest over. No timer action writes to the database: the stored
   record is deep-equal before and after Start, Stop and Rest over. *(test)*
5. **Ends with the screen; layout.** Mid-run, confirming Finish, Discarding, or unmounting
   `SessionScreen` removes the bar, leaves no pending interval and logs no React warning; the
   document's `scroll-padding-bottom` is removed. While the bar is shown: it is `position: fixed`
   with `bottom: 0` and its bottom padding includes `env(safe-area-inset-bottom)`;
   `SessionEditorView`'s content has bottom padding and the document has
   `scroll-padding-bottom`, both equal to the exported bar height plus the safe area; the button
   has `minHeight` and `minWidth` of at least `sizing.touchTarget`; the timer uses
   `typography.monoFontFamily`, `fontVariantNumeric: "tabular-nums"` and
   `typography.scale.timer`. Every colour, size and spacing comes from `styles/tokens.ts`.
   *(test, review)*
6. **Accessibility and no regressions.** `SessionScreen` has no axe violations idle, running,
   Rest over and unavailable. The bar's text pairs (`text`, `textMuted` and `accentWorkouts` on
   `surface`) are checked at 4.5:1 or more in `styles/tokens.test.ts`, added there if missing.
   Every existing test passes without a changed assertion, including the
   `session-scroll-to-next-exercise` tests, except one authorised change (developer,
   Artificer Checkpoint 2026-12-16): `components/SessionScreen.scroll.test.tsx` criterion 9
   adds `Start rest` to `NAMES.button`, since the screen now has this one new button.
   `docs/accessibility.md` has a `PENDING` row for the
   rest timer bar (`rest-timer-countdown`): the Start/Stop name change heard with a screen
   reader, `Rest over` announced once, focus not hidden under the bar, 320 px wide.
   `docs/codemap.md` lists the new files. *(test, review)*

## Edge cases
- **restSec bounds.** 0 makes Start unavailable; 1800 shows `30:00`. Values outside 0..1800 or
  not whole are refused by the schema before they are stored, so the bar never sees them.
- **Double tap on Start.** The first press starts the run and the button becomes `Stop rest`; a
  second tap stops it. This is the toggle the developer asked for, not a bug.
- **A typed but unsaved rest when Start is pressed.** The stored value is used. A typed value
  that is invalid shows its field error and is never used.
- **The current exercise changes during a run.** The run keeps its value and label; after it
  ends or is stopped, idle shows the new current exercise.
- **Every exercise done during a run.** The run continues to Rest over; then `Start rest` is
  unavailable with `All exercises done`.
- **Long background.** The page may stop ticks while hidden; on return the time is recomputed
  from `endsAt`, so it is right at once, or Rest over if it passed.
- **Device clock changed mid-run.** Back: the display is clamped to the rest started with.
  Forward: the run may end early. Accepted (Open question 5).
- **Finish dialog open during a run.** The bar keeps counting under the dialog; confirming ends
  the run with the screen.
- **Two windows on `/session`.** Each has its own timer; nothing is shared or stored.
- **Soft keyboard open.** Chrome on Android may cover the bar while a field is edited; the
  focused field stays visible because the browser scrolls it into the visual viewport.
- **Forced colours.** The `Rest over` text and the button names carry the state, not colour.
- **Very long exercise name.** The label line wraps (`wrapTextStyle`); the time and the button
  never leave the screen at 320 px. The bar's height constant assumes one label line, so a
  wrapped label may make the bar taller than the reserved padding; Artificer caps the label at
  two lines or sizes the padding from the rendered bar, and says which.

## Open questions / assumptions
1. **Developer's decision (2026-12-16): one always-visible bottom bar with a Start/Stop toggle**,
   replacing Herald's earlier per-section Start buttons and a bar shown only while running.
2. **Assumption (Herald): `no-rest` and `all-done` keep the bar visible with `0:00` and an
   unavailable `Start rest`**, plus a label saying why. Set aside: hiding the bar (against the
   developer's "always visible"), or timing the last exercise's rest after all are done.
3. **Assumption (Herald): Rest over shows `0:00` in the accent colour plus `Rest over`, and stays
   until Start or a change of current exercise.** Set aside: a separate Dismiss button (a second
   control the developer did not ask for), clearing it after a few seconds (missed if the user
   looks away), or going straight back to idle (no visible end without the beep).
4. **Assumption (Herald): system monospace stack with `tabular-nums`, 40/48 px, no font file.**
   Recommended because it adds no bytes to the bundle or precache, no licence and no dependency
   (Security Guild dependency rule), and works offline at once. On Android it renders as Droid
   Sans Mono or Roboto Mono, a clean stopwatch look, not a seven-segment one. Set aside: a
   self-hosted seven-segment font such as DSEG7 (SIL OFL 1.1, about 20-30 KB woff2 for digits
   and colon): it needs a licence file, a precache entry, `font-display` handling, and a
   one-sentence justification; it can be added later if the developer wants the LCD look.
5. **Assumption (Herald): wall clock (`Date.now`, injected) with clamping**, as ADR 0009 says.
   Set aside: `performance.now()`, which ignores clock changes but whose behaviour across device
   sleep on Android is not verified. A forward clock change ending a run early is accepted.
6. **Assumption (Herald): the display shows `m:ss`**, not `90s` like the section's `Rest 90s`,
   because a stopwatch reads in minutes and seconds. Set aside: whole seconds (`90`).
7. **Assumption (Herald): label line `Rest for <name>`** so the user sees which exercise's rest
   the bar holds. Set aside: digits only. It is one text node, so exact-text queries for the
   exercise name in existing tests keep matching only the section heading.
8. **Assumption (Herald): `scroll-padding-bottom` on the document while the bar is mounted**,
   plus bottom padding, so focused controls (WCAG 2.4.11) and the scroll to `Finish workout` are
   not hidden. Section scrolls use `block: "start"` and are unaffected. Set aside:
   `scroll-margin-bottom` on `Finish workout` only (would not cover tab focus elsewhere).
9. **Assumption (Herald): Start is `primaryButtonStyle`, Stop `secondaryButtonStyle`**, each with
   a leading icon; idle digits `textMuted`, running `text`, Rest over `accentWorkouts`.
10. **Kept from the approved defaults:** manual start; no reload survival; the stored `restSec`
    at Start, unchanged by edits during the run; recompute at least every 250 ms and on
    `visibilitychange`; offline works since nothing is fetched; Finish, Discard, expiry and
    unmount end the run with nothing written.
11. **Shared surfaces.** This slice owns the bar, its state and the hook's contract (Scope item
    9). `rest-timer-beep` and `rest-timer-wake-lock` must extend it, not add a second bar or
    timer. It reads `restSec`, owned by `workout-session`, and writes nothing.
12. **Size.** One new `/lib/domain` module, one hook, one component, six criteria: within one
    Artificer pass.
