# Feature Brief: rest-timer-wake-lock

> Status: approved at Herald Checkpoint (2026-12-17); open questions at their defaults.

Written by Herald (Feature Brief Mode) during `/quest-forge rest-timer-wake-lock`. Third and last
slice of `rest-timer`, split at its size check on 2026-12-16; `rest-timer-countdown` and
`rest-timer-beep` are done. Backlog entry: `docs/feature-backlog.md`, **rest-timer-wake-lock**.

## Title
Keep the screen awake while the rest countdown runs, with a one-line notice in the rest timer bar
when the browser cannot or will not keep it awake.

## Context
Quest Brief criterion 7: "While the rest timer is running, the phone's screen does not turn off by
itself, even when the countdown is longer than the device's configured screen-timeout." ADR 0009
and `docs/architecture.md` sections 3 and 5 fix the structure:
`navigator.wakeLock.request("screen")` when the timer starts, released on finish or cancel,
re-acquired on `visibilitychange` while still running (Android releases it when the page is
hidden), a visible notice instead of a silent failure, an adapter in `/lib/platform` and a
`useWakeLock` hook in `/hooks`, tested against a stubbed `navigator.wakeLock`.

**What exists today:**
- `hooks/useRestTimer.ts` exposes `state` (`idle`, `running` with `endsAt`, `over`); `running`
  ends on Stop, at zero and on unmount (`rest-timer-countdown`, Scope item 9). It ticks every
  250 ms and on `visibilitychange` (visible); a return after `endsAt` ends the run in that handler.
- `components/RestTimerBar.tsx` renders, inside the `group` `Rest timer`: the label line, the
  `role="status"` line (`Rest over`), then the row with the `timer` and the Start/Stop button. It
  wires `hooks/useRestBeep.ts`, whose beep adapter is `lib/platform/restBeeper.ts` (one instance per
  page load, failures logged once with `logEvent("warn", ...)`).
- `styles/restTimer.ts`: `REST_TIMER_BAR_HEIGHT` reserves the top edge, padding, two label lines,
  the `Rest over` line and the row. **No line is reserved for a notice** (countdown Warden),
  although the countdown Brief promised one below the button row. `REST_TIMER_RESERVED_SPACE`
  (height plus safe area) is used for the content's bottom padding and the document's
  `scroll-padding-bottom`; existing tests assert those through the constants, not literal pixels.
- `next.config.ts` sends `Permissions-Policy: camera=(), microphone=(), geolocation=()`; it does not
  restrict `screen-wake-lock`, so the default (allowed for the page's own origin) applies.
- jsdom has no `navigator.wakeLock`; no code or test references it yet.

**Modules this likely touches** (`docs/codemap.md`): a new adapter in `lib/platform/` (suggested
`screenWakeLock.ts`), a new hook `hooks/useWakeLock.ts`, `lib/domain/restTimer.ts` (two pure rules),
`components/RestTimerBar.tsx`, `styles/restTimer.ts`, a test fake (suggested
`testing/fakeWakeLock.ts`), `docs/codemap.md`, `docs/architecture.md`, ADR 0009's status line and
`docs/accessibility.md`.

## Scope
1. **Adapter (`/lib/platform`).** A small interface over the Screen Wake Lock API:
   - `isSupported()`: `true` only when `navigator.wakeLock` exists and has a `request` function.
     It reads `navigator` at call time, never at module load (the page is prerendered, where there
     is no `navigator`). An insecure context has no `navigator.wakeLock`, so it reads as
     unsupported.
   - `request()`: calls `navigator.wakeLock.request("screen")` and resolves to a held lock, or
     rejects with the browser's error (a synchronous throw becomes a rejection).
   - A held lock offers `release()`, which is safe to call more than once and never throws or
     rejects to its caller, and `onRelease(listener)`, called once when the lock is released for
     any reason (the sentinel's `release` event).
2. **Pure rules (`lib/domain/restTimer.ts`).** No state, `now` passed in:
   - `shouldHoldWakeLock(state, now, visible)`: `true` only when `state.phase` is `running`,
     `now < state.endsAt`, and the page is visible.
   - The notice text for a lock outcome: `unsupported` → `Can't keep the screen on in this
     browser`; `refused` → `Can't keep the screen on right now`; any other outcome → none. The texts
     are named constants.
3. **Held exactly while a run is running.** `hooks/useWakeLock.ts`, used by `RestTimerBar` with
   the timer's `state` and the injected clock, keeps one lock while `shouldHoldWakeLock` is true:
   - It requests when a run starts (at the latest in the effect after the Start press render). The
     request does not need the user gesture.
   - It releases when the run stops (`Stop rest`), reaches zero (`Rest over`), or the bar unmounts
     (Finish, Discard, leaving `/session`, the session ending elsewhere or expiring).
   - It never requests at mount, while idle, on a press of an unavailable `Start rest`, during
     `Rest over`, or while the page is hidden.
   - No change to `useRestTimer`'s contract or to `useRestBeep`; the wake lock reads the state the
     hook already exposes.
4. **At most one request at a time.** While a request is pending, nothing triggers another. When
   it settles: if the lock should still be held (rule above, evaluated then), it is kept; otherwise
   a granted lock is released at once and a rejection shows nothing. So Start, Stop, Start in quick
   succession makes one request in total if the first is still pending, and a lock granted after
   `Stop rest` is released immediately.
5. **Hidden and back.** When the page is hidden while running, the browser releases the lock; that
   release shows no notice. When the page becomes visible again and the rule holds (the run is
   still before `endsAt`), the hook requests again, once. A return at or after `endsAt` makes no
   request (the run ends as `Rest over`). A `visibilitychange` to visible while a lock is held or
   a request is pending makes no request.
6. **Lost while visible.** If the lock is released while the page is visible and the run is still
   running (for example battery saver turned on), the hook treats it as refused: the `refused`
   notice shows, and it does not request again at once. The next return to visible (rule above)
   requests again; if that succeeds, the notice clears.
7. **The notice.** A new line inside the `Rest timer` group, **below the button row**, present
   from mount and empty when there is nothing to say:
   - a `p` with `aria-live="polite"` and **no `role`**, so the bar keeps exactly one `status` and
     the screen gains no `alert`; screen readers hear the text once when it appears;
   - `typography.scale.sm`, `colors.textMuted` on `colors.surface` (a pair already checked at
     4.5:1), clamped to one line like the label (`WebkitLineClamp` 1, `overflowWrap: "anywhere"`);
   - it shows the `unsupported` text from the moment a run starts on a browser without the API, the
     `refused` text when a request rejects (any error, including `NotAllowedError`) or the lock is
     lost while visible (item 6), and nothing while a request is pending or a lock is held;
   - it clears when the run ends (Stop, Rest over, unmount) or a later request succeeds. It never
     shows while idle; each new run starts with it empty.
8. **Bar height.** `REST_TIMER_BAR_HEIGHT` gains exactly one `typography.scale.sm` line height
   (20 px) for the notice line, reserved always so nothing moves when it appears.
   `REST_TIMER_RESERVED_SPACE`, the content's bottom padding and the document's
   `scroll-padding-bottom` keep being derived from it, so they grow by the same 20 px and stay
   equal to each other. The top `scroll-padding-top` (`session-progress-bar`) is untouched.
9. **Failure is harmless, logged once.** Unsupported, a rejected request, a throwing request, a
   lost lock and a rejecting `release()` never throw, never show an error alert and never change
   the countdown, the beep or the `Rest over` state. One `logEvent("warn", "Screen wake lock
   unavailable", { reason })` per page load, `reason` being `unsupported` or `refused` (with the
   error's `name` when there is one). A rejecting `release()` is swallowed without a log.
10. **Nothing stored.** No new field, no database write, no schema change. No timer
    (`setTimeout`/`setInterval`) is added: no retry loop or back-off.
11. **Documentation.** `docs/codemap.md` lists the new files under `rest-timer-wake-lock`;
    `docs/architecture.md` ("Not built yet" and section 5) and ADR 0009's status line no longer
    list the wake lock as unbuilt; `docs/accessibility.md` gets a `PENDING` row for the notice.

## Out of scope
- `rest-timer-countdown` (`done`) owns the bar, its states, layout and the hook contract;
  `rest-timer-beep` (`done`) owns the beep adapter and `useRestBeep`. This slice adds one line and
  its own adapter and hook, and changes neither's behaviour.
- Keeping the screen awake outside a running countdown: while idle, during `Rest over`, during a
  set, or anywhere else in the app.
- Keeping the timer running, awake or audible in the background or with the phone locked (Quest
  Brief, "Out of scope"). A locked or hidden page loses the lock, as Android decides.
- A setting or toggle to turn keep-awake off, a "keep awake" button, or any retry button in the
  notice.
- A fallback for unsupported browsers (a hidden looping video or similar "NoSleep" technique).
- Warning about the wake lock before a run starts (for example a notice while idle).
- Vibration of any kind; notifications.
- Detecting battery saver or the device's screen timeout; the app only knows the request outcome.
- Any change to `session-progress-bar`'s band or `scroll-padding-top`.

## Acceptance criteria
Component tests render `SessionScreen` against a real database with Push day (Bench press,
`restSec` 90, then Running, `restSec` 60), an injected clock, fake intervals, controllable
`document.visibilityState`, and a fake `navigator.wakeLock` (a test helper) that records each
`request` call and its argument, lets the test grant or reject each request when it chooses,
returns sentinels that count `release()` calls and can fire `release` as the browser would.

1. **Adapter at the boundary.** Unit tests of the `/lib/platform` adapter, with a fake
   `navigator`: `isSupported()` is `false` with no `wakeLock`, with `wakeLock` lacking `request`,
   and `true` with both; `request()` calls `request("screen")` once and resolves to a lock; a
   rejection (`NotAllowedError`) and a synchronous throw both reject; `release()` twice calls the
   sentinel's `release` once and a rejecting sentinel `release` is not surfaced; `onRelease` runs
   once on the sentinel's `release` event. `/lib` coverage stays at its committed threshold. The
   pure rules: `shouldHoldWakeLock` is `true` for running with `endsAt` 1 090 000 at 1 089 999 and
   visible; `false` at 1 090 000, when hidden, when idle and when over; the notice text is exactly
   `Can't keep the screen on in this browser` for unsupported, `Can't keep the screen on right
   now` for refused, and none otherwise. *(test)*
2. **Held exactly while running.** No request at mount, after pressing an unavailable `Start rest`,
   or while idle. `Start rest` makes exactly one `request("screen")`; once granted, no notice shows.
   The lock is released exactly once by each of: `Stop rest` at 1 010 000; reaching `Rest over` at
   1 090 000 (no request after it, up to 1 690 000); confirming `Finish workout` mid-run;
   confirming `Discard workout` mid-run; unmounting `SessionScreen` mid-run (no React warning).
   No interval or timeout is pending after any of these (`vi.getTimerCount()` is 0). *(test)*
3. **No double requests.** With the first request still pending: Start, Stop, Start makes one
   request in total; granting it then keeps it held (released once, at the later Stop). Start,
   Stop with the request pending, then granting it: the lock is released at once. Two
   `visibilitychange` (visible) events while held or pending make no request. Rejecting a request
   after Stop shows no notice. *(test)*
4. **Hidden and back.** Running and granted: hidden at 1 020 000, the fake fires `release`: no
   notice. Visible at 1 050 000: exactly one new request; granted, no notice. Hidden at
   1 060 000 with ticks frozen, visible at 1 200 000: `Rest over` shows and no request is made.
   Visible while idle: no request. Lost while visible (the fake fires `release` at 1 030 000,
   page visible): the notice reads `Can't keep the screen on right now`, no request follows at
   once; hidden then visible at 1 040 000 makes one request, and granting it clears the notice.
   *(test)*
5. **The notice.** Without `navigator.wakeLock`: before Start the notice line is empty; after
   Start it reads `Can't keep the screen on in this browser`, the countdown runs exactly as in
   `rest-timer-countdown` criteria 3 and 4, and the notice is empty again after Stop, after Rest
   over, and before the next Start; the next run shows it again. With a request rejected with a
   `NotAllowedError`: `Can't keep the screen on right now`, same clearing. In both cases the notice
   is a `p` with `aria-live="polite"` and no `role`, inside the `Rest timer` group after the
   button row; the group still has exactly one `status` and the screen no `alert`; nothing is
   thrown; exactly one warn log line naming the wake lock is written per page load (also after a
   second failing run). `SessionScreen` has no axe violations with each notice shown. *(test)*
6. **Layout; no regressions; manual check.** `REST_TIMER_BAR_HEIGHT` equals its previous value
   plus `typography.scale.sm[1]`; the notice style uses `typography.scale.sm`,
   `colors.textMuted` and a one-line clamp; every value comes from `styles/tokens.ts`. Every
   existing test passes with no changed assertion: the existing bar, scroll-padding and padding
   tests compare against the constants, and in them jsdom has no wake lock, so the unsupported
   notice may show while running without matching any existing query. `docs/codemap.md`,
   `docs/architecture.md`, ADR 0009 and `docs/accessibility.md` are updated (Scope item 11).
   Quest Brief criterion 7 is checked manually on the Android phone (`docs/architecture.md`
   section 7): with the screen timeout at 30 s and a 90 s rest, the screen stays on until
   `Rest over`; after switching apps and back mid-run it stays on again; both notice texts fit on
   one line at 320 px. *(test, review, manual)*

## Edge cases
- **Release arrives late or twice.** The browser's `release` event after the hook already released
  the lock (Stop, Rest over, unmount) shows nothing and requests nothing.
- **Request settles after unmount.** A grant is released at once; a rejection is ignored; no
  React state update after unmount, no warning.
- **Request pending when the page is hidden.** If it is granted while hidden, the rule is false,
  so it is released; the return to visible requests again.
- **Page hidden when Start would be pressed.** Not possible in practice; the rule forbids a
  request while hidden anyway.
- **Battery saver on before Start.** Chrome may reject with `NotAllowedError`: the refused notice
  shows for that run; a later run requests again.
- **Unsupported browser.** Every run shows the unsupported notice; one warn per page load, not per
  run.
- **Insecure origin** (plain HTTP on a LAN IP during development). No `navigator.wakeLock`, so the
  unsupported notice. Production is HTTPS on Vercel; `localhost` counts as secure.
- **Device clock changed mid-run.** The rule uses the same injected clock as the countdown; a jump
  forward ends the run early, and the lock with it. Accepted, as the countdown already accepts it.
- **Finish dialog open during a run.** The lock stays held under the dialog; confirming releases it.
- **Two windows on `/session`.** Each holds its own lock for its own run; nothing is shared.
- **Large system font.** The notice is clamped to one line, so a long text may be cut at the end;
  the bar's reserved height stays correct. Accepted, as the label's two-line cap is.
- **Forced colours.** The notice is text, so it stays visible.

## Open questions / assumptions
No Guild covers these product calls; Herald drafted each with a default to confirm or override.
1. **Assumption (Herald): the lock is released at `Rest over`,** following criterion 7's "while
   the rest timer is running". The screen may then turn off after the usual timeout. Set aside:
   holding it until the next Start or for a short grace period (keeps the screen on with nothing
   counting).
2. **Assumption (Herald): two notice texts,** `Can't keep the screen on in this browser`
   (unsupported) and `Can't keep the screen on right now` (refused or lost), so the user knows
   whether trying again later can help. Set aside: one text for both; a longer text naming battery
   saver (does not fit one line at 320 px, and the cause is a guess).
3. **Assumption (Herald): the notice shows only while a run is running,** and clears on Stop,
   Rest over or a later successful request. Set aside: showing the unsupported notice while idle
   (permanent clutter on browsers that will never support it), or keeping it after the run until
   the next Start.
4. **Assumption (Herald): `aria-live="polite"` without a `role`, in `textMuted`.** Announced once,
   without adding a second `status` (existing tests query the bar's single `status`) or an
   `alert` (several session tests assert there is none). `textMuted` on `surface` is an already
   checked pair. Set aside: `role="status"` (breaks those queries), `role="alert"` (too loud for
   a non-blocking condition, and breaks them too), or `colors.warning` (an unchecked pair).
5. **Assumption (Herald): the notice line is always reserved (20 px),** so nothing moves when it
   appears and the scroll padding stays a constant. Cost: 20 px less content on screen while the
   bar is shown, even on a phone where the notice never appears. Set aside: growing the bar only
   while the notice shows (layout jump, and the scroll padding would have to follow the state).
6. **Assumption (Herald): a lock lost while visible shows the refused notice and waits for the
   next return to visible** instead of requesting again at once. Avoids a request loop if the
   system keeps releasing it. Set aside: one immediate re-request, or a timed retry (adds a timer).
7. **Assumption (Herald): the request is made from an effect when the run starts,** not inside the
   Start press; the Wake Lock API needs a visible page, not a user gesture. Either placement meets
   the criteria; the effect keeps `onStart` free for the beep.
8. **Assumption (Herald): the test fake is a stubbed `navigator.wakeLock`** installed by a helper,
   as `docs/architecture.md` section 3 says, since `SessionEditorView` renders the bar without
   props. Adapter unit tests pass a fake `navigator` directly.
9. **Assumption (Herald): one warn log per page load,** as the beep does; the notice already
   tells the user. Set aside: one per run (noisy), or none (hides the cause from remote debugging).
10. **Shared surfaces.** This slice extends the bar owned by `rest-timer-countdown` with one line
    and one hook call, adds its own adapter beside `restBeeper.ts`, and adds no data. It reads
    the hook's `state` only; `useRestTimer` and `useRestBeep` are unchanged.
11. **Size.** One new `/lib/platform` adapter, one hook, two pure rules in an existing
    `/lib/domain` module, one test fake, one bar line and six criteria: within one Artificer pass.
