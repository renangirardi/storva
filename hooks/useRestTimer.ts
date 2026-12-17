import { useEffect, useRef, useState } from "react";
import {
  isRestOverStale,
  REST_IDLE,
  remainingRestSeconds,
  restIdleExerciseId,
  startRest,
  tickRest,
  type RestIdleState,
  type RestTimerState,
} from "@/lib/domain/restTimer";

// The rest timer's state (docs/features/rest-timer-countdown.md, Scope items
// 4, 5 and 9; ADR 0009). It keeps an end time, never a tick count, and
// writes nothing: a run lives and dies with the component that uses it.

const TICK_MS = 250;

export type { RestTimerState };

export interface UseRestTimerOptions {
  /** The idle state of the stored record; the hook follows it when idle. */
  idle: RestIdleState;
  /** Epoch milliseconds; injectable for tests. */
  now?: () => number;
  /** Called synchronously inside the Start press, e.g. to unlock audio. */
  onStart?: () => void;
  /** Called once when a run reaches zero, with the run's end time. */
  onEnd?: (endsAt: number) => void;
}

export interface RestTimer {
  state: RestTimerState;
  /** Whole seconds to show: the stored rest when idle, the rest left when running. */
  seconds: number;
  /** The Start / Stop button's handler. */
  toggle: () => void;
}

interface Latest {
  stored: RestTimerState;
  now: () => number;
  onEnd?: (endsAt: number) => void;
  currentId: string | null;
}

/** While `active`, calls `tick` every 250 ms and when the page turns visible. */
function useRestTicks(active: boolean, tick: () => void) {
  const latest = useRef(tick);
  useEffect(() => {
    latest.current = tick;
  });
  useEffect(() => {
    if (!active) {
      return;
    }
    const run = () => latest.current();
    const interval = setInterval(run, TICK_MS);
    function handleVisibility() {
      if (document.visibilityState === "visible") {
        run();
      }
    }
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [active]);
}

/** One tick: refresh the clock, or end the run once it reaches zero. */
function tickRun(
  latest: Latest,
  setClock: (at: number) => void,
  setStored: (next: RestTimerState) => void,
) {
  const { stored, now, onEnd, currentId } = latest;
  if (stored.phase !== "running") {
    return;
  }
  const at = now();
  const next = tickRest(stored, at, currentId);
  if (next === stored) {
    setClock(at);
    return;
  }
  // A second tick before the next render must not end the run again.
  latest.stored = REST_IDLE;
  setStored(next);
  onEnd?.(stored.endsAt);
}

export function useRestTimer({
  idle,
  now = Date.now,
  onStart,
  onEnd,
}: UseRestTimerOptions): RestTimer {
  const [stored, setStored] = useState<RestTimerState>(REST_IDLE);
  const [clock, setClock] = useState(0);
  const currentId = restIdleExerciseId(idle);
  const latest = useRef<Latest>({ stored, now, onEnd, currentId });
  useEffect(() => {
    latest.current = { stored, now, onEnd, currentId };
  });

  // "Rest over" ends when the current exercise changes (derived in render).
  const overIsStale = isRestOverStale(stored, currentId);
  if (overIsStale) {
    setStored(REST_IDLE);
  }
  const state = overIsStale ? REST_IDLE : stored;

  useRestTicks(state.phase === "running", () =>
    tickRun(latest.current, setClock, setStored),
  );

  function toggle() {
    if (state.phase === "running" || idle.kind !== "ready") {
      setStored(REST_IDLE);
      return;
    }
    onStart?.();
    const at = now();
    setClock(at);
    setStored(startRest(idle, at));
  }

  let seconds = idle.kind === "ready" ? idle.restSec : 0;
  if (state.phase === "running") {
    seconds = remainingRestSeconds(state.endsAt, clock, state.restSec);
  } else if (state.phase === "over") {
    seconds = 0;
  }
  return { state, seconds, toggle };
}
