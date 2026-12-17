# ADR 0009: Rest timer from timestamps, a Web Audio beep and the Screen Wake Lock

## Status
Accepted

Decided by Loremaster at `/quest-embark` in `docs/architecture.md`, section 5; the developer
approved it at the Loremaster Checkpoint. Moved here when that file was cut to 300 lines
(`/quest-adopt` upgrade to Guilds 0.1.35, 2026-12-03). Countdown built (`rest-timer-countdown`);
beep and wake lock not yet (`rest-timer-beep`, `rest-timer-wake-lock`).

Confirmed by the developer at /quest-adopt, Loremaster Checkpoint, 2026-12-03 (moved; first approved
at /quest-embark).

## Context
The rest timer must count down reliably on an Android phone, beep when it ends with no
vibration (criterion 6), keep the screen awake while it runs, and work offline. A render loop
can be throttled or paused, Chrome's autoplay policy blocks audio not started by a user
gesture, and Android releases a wake lock when the page is hidden. Only structural decisions
are made here; behaviour belongs to the `rest-timer` Feature Brief.

## Decision
- **Timestamp-based countdown.** The timer stores `endsAt`; it does not count ticks.
  Remaining time is the pure function `endsAt - now` in `/lib`, so a throttled or paused
  render loop cannot drift.
- **Beep via the Web Audio API.** An oscillator is generated in code, so there is no audio
  file and no network. The `AudioContext` is created/resumed inside the user gesture that
  starts the timer, which Chrome's autoplay policy requires. There is no Vibration API call
  anywhere (criterion 6).
- **Screen Wake Lock.** Request `navigator.wakeLock.request("screen")` when the timer starts
  and release it on finish or cancel. Android releases the lock automatically when the page is
  hidden, so it is re-acquired on `visibilitychange` if the timer is still running. If the API
  is unsupported, show a visible notice instead of failing silently.
- Both adapters live in `/lib/platform`, behind small interfaces, so the timer logic can be
  tested with fakes.

## Consequences
- Easier: the countdown does not drift, and the timer logic is unit-testable.
- Harder: the beep and the wake lock can only be verified on a real device (manual checks,
  `docs/architecture.md`, section 7).
- Open product decisions for the `rest-timer` Brief:
  - Whether a running timer should survive an app reload or tab discard. Persisting `endsAt`
    on the in-progress session would allow it, and the model leaves room for that as an
    optional field.
  - Whether the timer starts automatically when a set is marked done.
