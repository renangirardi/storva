# Feature Brief: rest-timer-beep

> Status: approved at Herald Checkpoint (2026-12-16); open questions at their defaults, item 6
> resolved by the developer.

Written by Herald (Feature Brief Mode) during `/quest-forge rest-timer-beep`. Second slice of
`rest-timer`, split at its size check on 2026-12-16; `rest-timer-countdown` is done and
`rest-timer-wake-lock` is a later, separate slice.

## Title
A beep when the rest countdown reaches zero

## Context
The Quest Brief's app-level criterion 6 says: "When the rest timer reaches zero, the device plays
an audible beep and does not vibrate." Vibration is explicitly out of scope ("A beep is the only
signal"). ADR 0009 and `docs/architecture.md` section 5 fix the structure: an oscillator
generated in code with the Web Audio API (no audio file, no network), an `AudioContext` created or
resumed inside the user gesture that starts the timer (Chrome's autoplay policy), no Vibration API
call anywhere, and the adapter in `/lib/platform` behind a small interface, tested against a
stubbed `AudioContext`.

What exists (`rest-timer-countdown`):

- `lib/domain/restTimer.ts`: `restEndsAt`, `remainingRestSeconds`, `tickRest` and the
  `idle` / `running` / `over` state; `running` carries `endsAt`.
- `hooks/useRestTimer.ts`: ticks every 250 ms while running and once on `visibilitychange`
  (visible); `onStart` is called synchronously inside the Start press, `onEnd` once when a run
  reaches zero. Stop and unmount never call `onEnd`. While the page is hidden Chrome may still
  run (throttled) ticks, so `onEnd` can fire while hidden, or only on return if ticks froze.
- `components/RestTimerBar.tsx`: the always-visible bottom bar, `Start rest` / `Stop rest`, the
  `Rest over` state and its `status` live region. It forwards `onStart` / `onEnd` props, which
  nothing passes yet. `components/SessionEditorView.tsx` renders it.
- `lib/platform/logEvent.ts`: the Monitoring Guild log shape.

Modules this slice likely touches: `lib/platform/` (new beep adapter), `lib/domain/restTimer.ts`
(the foreground rule), `hooks/` (a thin hook that wires the adapter), `hooks/useRestTimer.ts`
(`onEnd` receives the ended run's `endsAt`), and `components/SessionEditorView.tsx` or
`components/RestTimerBar.tsx` (wiring).

## Scope
1. **Beep adapter (`/lib/platform`).** A small interface with two operations:
   - `unlock()`: called inside the Start press. On first call it creates the page's single
     `AudioContext` (from `window.AudioContext`, falling back to `webkitAudioContext`); on every
     call it calls `resume()` if the context is not `running`. It never plays a sound.
   - `beep()`: plays the beep pattern on that context, scheduled with the context's clock. If the
     context is not `running` it calls `resume()` first. If `unlock()` never ran (no context),
     it does nothing.
   One `AudioContext` per page load, reused by every run and every session; it is never created
   at mount, on Stop, or when Start is unavailable, and never closed.
2. **The beep pattern.** Three tones, each 880 Hz `sine`, 150 ms long, 100 ms apart (650 ms in
   total), at gain 0.6 with a 10 ms linear ramp up and down on each tone (no click). Each tone is
   its own `OscillatorNode` through a `GainNode` to `destination`, stopped at its end time. The
   values are named constants in the adapter, so the device check can tune them without
   changing behaviour (Open question 2).
3. **When it beeps: once, at zero, in the foreground.** When a run reaches zero, the beep plays
   once if, and only if, the page was visible at the run's end time: `document.visibilityState`
   is `visible` when `onEnd` fires, and the page has not been hidden since `endsAt` (it last
   became visible at or before `endsAt`). A run that reached zero while the page was hidden ends
   silently, both while hidden and on return; the visible `Rest over` state is unchanged. The
   rule is a pure function in `lib/domain/restTimer.ts`, taking `endsAt`, the time the page last
   became visible, and whether it is visible now.
4. **Hook contract extension.** `onEnd` receives the ended run's `endsAt` (an additive argument;
   existing callers and tests keep working). `onStart` is unchanged.
5. **Wiring.** A thin hook (e.g. `hooks/useRestBeep.ts`) tracks when the page last became visible
   (initialised at mount if visible), and returns `onStart` (calls `unlock()`) and `onEnd`
   (applies Scope item 3, then calls `beep()`). It is wired into the existing bar; there is no
   second timer and no second bar (`rest-timer-countdown`, Open question 11). The bar's own
   `onStart` / `onEnd` props keep working.
6. **No vibration.** No code calls `navigator.vibrate` or any other haptic API.
7. **Failure is silent to the user, logged once.** If `AudioContext` is missing, its constructor
   throws, or `resume()` rejects, there is no beep, no error UI and no thrown error; the timer
   behaves exactly as today. One `logEvent("warn", ...)` per page load names the reason. A
   failure never stops a later run from beeping if the context recovers.
8. **Nothing stored.** No new field, no database write, no schema change.
9. **Documentation.** `docs/codemap.md` lists the new files; `docs/architecture.md` "Not built
   yet" and section 5 no longer list the beep as unbuilt.

## Out of scope
- `rest-timer-wake-lock` (`planned`): the Screen Wake Lock and its notice.
- Beeping, notifying or running in the background or with the phone locked (Quest Brief, "Out
  of scope"), and a late beep on return for a run that ended while hidden (Scope item 3).
- Vibration of any kind (Quest Brief, "Out of scope").
- Audio files, a sound picker, a volume setting, a mute toggle, or a "sound unavailable" notice
  in the UI.
- Warning tones before zero (for example at 3, 2, 1 seconds), or a repeating alarm.
- Any change to the countdown's display, states, Start/Stop behaviour, layout or accessible
  names (`rest-timer-countdown`).
- Surviving a reload or a tab discard, and starting automatically when a set is marked done
  (developer's choices for v1, `docs/architecture.md` section 5).

## Acceptance criteria
Component tests render `SessionScreen` against a real database with Push day (Bench press,
`restSec` 90, then Running, `restSec` 60), with an injected clock, fake timers, a stubbed
`window.AudioContext` that records created contexts, `resume()` calls, oscillators (type,
frequency, start and stop times) and gain changes, and a controllable
`document.visibilityState`.

1. **Foreground rule.** The pure function returns: `true` for `endsAt` 1 090 000, visible since
   0, visible now; `true` for visible since 1 090 000 (equal); `false` for visible since
   1 090 001; `false` whenever not visible now, whatever the times. No input is changed. *(test)*
2. **Unlocked by the Start press.** No `AudioContext` exists after mount, after pressing an
   unavailable `Start rest`, or after `Stop rest`. Pressing `Start rest` creates exactly one
   context and calls `resume()` synchronously inside the press when its state is `suspended`.
   A second run (Stop, Start again) and a run after Finish and a new session reuse the same
   context and create no other. No oscillator starts during any press. *(test)*
3. **Beeps once at zero in the foreground.** Page visible throughout: a run started at 1 000 000
   plays nothing before 1 090 000 and, when the bar shows `Rest over`, starts exactly three
   `sine` oscillators at 880 Hz, 150 ms long and 100 ms apart from the first, each through a
   gain ramping 0 → 0.6 → 0. Later ticks, a `visibilitychange`, and staying in Rest over until
   1 690 000 start no more. `Stop rest` before zero and unmounting mid-run (Finish, Discard,
   leaving `/session`) start none. Two consecutive runs left to zero beep once each. *(test)*
4. **Silent when it ends hidden.** (a) Hidden at 1 080 000, ticks keep running, zero reached
   hidden: no oscillator; on becoming visible at 1 200 000, `Rest over` shows and no oscillator
   starts. (b) Hidden at 1 080 000, no ticks until visible at 1 200 000, where the run ends:
   `Rest over` shows, no oscillator. (c) Hidden at 1 020 000, visible again at 1 050 000, zero
   at 1 090 000: three tones play. `onEnd` receives the run's `endsAt` (1 090 000) in every
   case, and is still called exactly once. *(test)*
5. **No vibration; failures are harmless.** With `navigator.vibrate` stubbed, a full run to
   `Rest over` (visible and hidden variants) never calls it; no source file outside tests
   references `vibrate`. With `window.AudioContext` (and `webkitAudioContext`) undefined, with a
   constructor that throws, and with `resume()` rejecting: Start, the countdown, `Rest over`
   and Stop behave exactly as in `rest-timer-countdown` criteria 3 and 4, nothing is thrown, no
   error is shown, and exactly one `warn` log line is written per page load. *(test, review)*
6. **Adapter at the boundary; no regressions.** The adapter in `/lib/platform` has unit tests
   against the stubbed `AudioContext` covering `unlock()` before and after creation, `beep()`
   with no context, with a `suspended` context and with a `running` one, keeping `/lib`
   coverage at its committed threshold. `SessionScreen` has no axe violations in Rest over.
   Every existing test passes without a changed assertion (`onEnd` gaining an argument breaks
   none). `docs/codemap.md` lists the new files. Quest Brief criterion 6 (an audible beep and
   no vibration on the Android phone) is checked manually on the device, per
   `docs/architecture.md` section 7. *(test, review, manual)*

## Edge cases
- **Start pressed while a previous beep is still playing** (within 650 ms of Rest over). The
  tones finish; the new run starts normally and beeps at its own zero.
- **Context suspended by the system mid-run** (e.g. the page was hidden and came back before
  zero). `beep()` calls `resume()` first; Chrome allows it after the earlier Start gesture. If
  it rejects, no beep and one warn log (Scope item 7); `Rest over` still shows.
- **Phone on silent or media volume at zero.** The beep follows the media volume; it may be
  inaudible. Nothing in the app can detect or override this; the visible `Rest over` remains
  the fallback signal.
- **Headphones or Bluetooth connected.** The beep plays wherever Android routes media audio.
- **Page visible but not focused** (split screen, another window on top that does not hide the
  page). `visibilityState` is `visible`, so it beeps.
- **Clock moved during a run.** `endsAt` and the visibility time use the same injected clock
  (`Date.now`); a clock change can make a hidden end look visible or the reverse by the size of
  the jump. Accepted, as the countdown already accepts clock changes.
- **Remount without reload** (a new session after Finish). The page-level context is reused;
  the visibility time is re-initialised at mount.
- **Unavailable Start** (`no-rest`, `all-done`). `onStart` is not called, so no context is made.

## Open questions / assumptions
1. **Assumption (Herald, from the backlog wording "in the foreground"): a run that reached zero
   while the page was hidden never beeps, not even on return.** Set aside: beeping on return
   (a late, confusing sound possibly minutes after the rest ended, and the visible `Rest over`
   already tells the user) and beeping whenever `onEnd` fires while visible (inconsistent: it
   would depend on whether Chrome happened to throttle or freeze the hidden ticks).
2. **Assumption (Herald): three 880 Hz sine tones of 150 ms, 100 ms apart, gain 0.6.** Chosen
   to be distinct from a phone notification and audible in a gym; whether it is loud enough is
   only known on the device (Quest Brief criterion 6). The values are named constants; tuning
   them after the device check is a constant change, not a behaviour change, and criterion 3's
   numbers move with it. Set aside: a single long tone (easier to miss), a square wave (louder
   but harsh), a repeating alarm until dismissed (needs a dismiss control nobody asked for).
3. **Assumption (Herald): no UI notice when audio is unavailable; one warn log instead.** Chrome
   on Android always has Web Audio, so the notice would never show on the target device. ADR
   0009 requires a notice only for the wake lock. Set aside: a bar notice like the wake lock's.
4. **Assumption (Herald): one `AudioContext` per page load, never closed.** Chrome limits how
   many contexts a page may hold; closing it on unmount would need a new gesture-created context
   for the next session anyway, which Start already provides, so either works; reuse is simpler.
5. **Assumption (Herald): `onEnd` gains an `endsAt` argument** rather than the wiring guessing
   the end time. It is additive; no existing assertion checks `onEnd`'s arguments.
6. **Resolved (developer, 2026-12-16): the beep does not need to duck music another app is
   playing.** No audio-focus or ducking behavior is required or tested in this slice.
7. **Shared surfaces.** This slice extends the bar and hook contract owned by
   `rest-timer-countdown` (additive `onEnd` argument only) and adds no data. The beep adapter in
   `/lib/platform` is owned by `rest-timer-beep`; `rest-timer-wake-lock` adds its own adapter
   beside it and does not use this one.
8. **Size.** One `/lib/platform` adapter, one pure function, one thin hook, a one-argument
   change to `useRestTimer`, wiring and six criteria: within one Artificer pass.
