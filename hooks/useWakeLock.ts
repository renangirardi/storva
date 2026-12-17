import { useEffect, useRef, useState } from "react";
import {
  shouldHoldWakeLock,
  wakeLockNotice,
  type RestTimerState,
} from "@/lib/domain/restTimer";
import {
  createScreenWakeLock,
  warnWakeLockUnavailableOnce,
} from "@/lib/platform/screenWakeLock";
import {
  createWakeLockController,
  type WakeLockController,
} from "@/lib/platform/wakeLockController";

// Keeps the screen on while a rest run is running (docs/features/
// rest-timer-wake-lock.md, Scope items 3 to 7; ADR 0009). It reads the
// state `useRestTimer` exposes and starts no timer of its own.

const pageWakeLock = createScreenWakeLock();

interface Latest {
  state: RestTimerState;
  now: () => number;
}

/** Returns the notice to show: empty unless the run cannot hold the lock. */
export function useWakeLock(
  state: RestTimerState,
  now: () => number = Date.now,
): string {
  // The end time of the run whose request was refused or whose lock was lost.
  const [refusedRun, setRefusedRun] = useState<number | null>(null);
  const latest = useRef<Latest>({ state, now });
  const controller = useRef<WakeLockController | null>(null);
  useEffect(() => {
    latest.current = { state, now };
  });

  useEffect(() => {
    const own = createWakeLockController({
      adapter: pageWakeLock,
      shouldHold: () =>
        shouldHoldWakeLock(
          latest.current.state,
          latest.current.now(),
          document.visibilityState === "visible",
        ),
      onRefused: (error) => {
        warnWakeLockUnavailableOnce("refused", error);
        const { state: now } = latest.current;
        setRefusedRun(now.phase === "running" ? now.endsAt : null);
      },
      onHeld: () => setRefusedRun(null),
      onUnsupported: () => warnWakeLockUnavailableOnce("unsupported"),
    });
    controller.current = own;
    const onVisibility = () => own.pageVisibilityChanged();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      own.dispose();
    };
  }, []);

  const endsAt = state.phase === "running" ? state.endsAt : null;
  useEffect(() => {
    controller.current?.sync();
  }, [endsAt, state.phase]);

  if (state.phase !== "running") {
    if (refusedRun !== null) {
      setRefusedRun(null);
    }
    return "";
  }
  if (!pageWakeLock.isSupported()) {
    return wakeLockNotice("unsupported");
  }
  return wakeLockNotice(refusedRun === state.endsAt ? "refused" : "held");
}
