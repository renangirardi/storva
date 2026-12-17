import { useEffect, useRef } from "react";
import { shouldBeepAtEnd } from "@/lib/domain/restTimer";
import { createRestBeeper } from "@/lib/platform/restBeeper";

// One beeper, so one AudioContext, per page load.
const pageBeeper = createRestBeeper();

export interface RestBeep {
  /** Inside the Start press: unlocks audio. */
  onStart: () => void;
  /** When a run reaches zero: beeps if the page was visible throughout. */
  onEnd: (endsAt: number) => void;
}

/**
 * Wires the beep to the rest timer (docs/features/rest-timer-beep.md, Scope
 * item 5). It tracks when the page last became visible. Call it before
 * `useRestTimer`, so its `visibilitychange` listener runs first.
 */
export function useRestBeep({
  now = Date.now,
  onStart,
  onEnd,
}: {
  now?: () => number;
  /** The caller's own handlers still run, after the beep's. */
  onStart?: () => void;
  onEnd?: (endsAt: number) => void;
} = {}): RestBeep {
  const visibleSince = useRef(Number.POSITIVE_INFINITY);
  const clock = useRef(now);
  useEffect(() => {
    clock.current = now;
  });
  useEffect(() => {
    function markVisible() {
      if (document.visibilityState === "visible") {
        visibleSince.current = clock.current();
      }
    }
    markVisible();
    document.addEventListener("visibilitychange", markVisible);
    return () => document.removeEventListener("visibilitychange", markVisible);
  }, []);

  return {
    onStart: () => {
      pageBeeper.unlock();
      onStart?.();
    },
    onEnd: (endsAt) => {
      const visibleNow = document.visibilityState === "visible";
      if (shouldBeepAtEnd(endsAt, visibleSince.current, visibleNow)) {
        pageBeeper.beep();
      }
      onEnd?.(endsAt);
    },
  };
}
