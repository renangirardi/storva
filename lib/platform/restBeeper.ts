import { logEvent } from "./logEvent";

// The rest timer's beep (docs/features/rest-timer-beep.md; ADR 0009): three
// sine tones generated with the Web Audio API, no audio file. Tune the
// pattern here after the device check; behaviour does not change.
export const BEEP_FREQUENCY_HZ = 880;
export const BEEP_TONE_COUNT = 3;
export const BEEP_TONE_SECONDS = 0.15;
export const BEEP_GAP_SECONDS = 0.1;
export const BEEP_GAIN = 0.6;
export const BEEP_RAMP_SECONDS = 0.01;

export interface RestBeeper {
  /** Call inside the Start press: creates or resumes the context. Silent. */
  unlock: () => void;
  /** Plays the pattern; does nothing if `unlock` never made a context. */
  beep: () => void;
}

type AudioContextConstructor = new () => AudioContext;

function audioContextConstructor(): AudioContextConstructor | undefined {
  const scope = window as unknown as {
    AudioContext?: AudioContextConstructor;
    webkitAudioContext?: AudioContextConstructor;
  };
  return scope.AudioContext ?? scope.webkitAudioContext;
}

function scheduleTone(context: AudioContext, start: number) {
  const end = start + BEEP_TONE_SECONDS;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = BEEP_FREQUENCY_HZ;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(BEEP_GAIN, start + BEEP_RAMP_SECONDS);
  gain.gain.setValueAtTime(BEEP_GAIN, end - BEEP_RAMP_SECONDS);
  gain.gain.linearRampToValueAtTime(0, end);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(end);
}

function resumeContext(
  target: AudioContext,
  fail: (reason: string, error?: unknown) => void,
) {
  if (target.state === "running") {
    return;
  }
  try {
    void Promise.resolve(target.resume()).catch((error: unknown) =>
      fail("resume rejected", error),
    );
  } catch (error) {
    fail("resume threw", error);
  }
}

/**
 * A beeper owns at most one `AudioContext`, never closed. Failures are
 * silent to the user and logged once per beeper (one per page load).
 */
export function createRestBeeper(): RestBeeper {
  let context: AudioContext | null = null;
  let warned = false;

  function fail(reason: string, error?: unknown) {
    if (warned) {
      return;
    }
    warned = true;
    logEvent("warn", "Rest timer beep unavailable", {
      reason,
      error: error instanceof Error ? error.message : undefined,
    });
  }

  function unlock() {
    if (context === null) {
      const Context = audioContextConstructor();
      if (Context === undefined) {
        fail("AudioContext missing");
        return;
      }
      try {
        context = new Context();
      } catch (error) {
        fail("AudioContext constructor threw", error);
        return;
      }
    }
    resumeContext(context, fail);
  }

  function beep() {
    if (context === null) {
      return;
    }
    const target = context;
    try {
      resumeContext(target, fail);
      for (let index = 0; index < BEEP_TONE_COUNT; index += 1) {
        const offset = index * (BEEP_TONE_SECONDS + BEEP_GAP_SECONDS);
        scheduleTone(target, target.currentTime + offset);
      }
    } catch (error) {
      fail("beep failed", error);
    }
  }

  return { unlock, beep };
}
