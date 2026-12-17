"use client";

import { useEffect } from "react";
import { useRestBeep } from "@/hooks/useRestBeep";
import { useRestTimer } from "@/hooks/useRestTimer";
import { useWakeLock } from "@/hooks/useWakeLock";
import {
  formatRestClock,
  restIdleState,
  type RestIdleState,
} from "@/lib/domain/restTimer";
import type { SessionExercise } from "@/lib/domain/workoutSession";
import {
  REST_TIMER_RESERVED_SPACE,
  restTimerBarStyle,
  restTimerDigitsStyle,
  restTimerLabelStyle,
  restTimerNoticeStyle,
  restTimerRowStyle,
  restTimerStatusStyle,
} from "@/styles/restTimer";
import { colors } from "@/styles/tokens";
import RestTimerButton from "./RestTimerButton";

export interface RestTimerBarProps {
  exercises: readonly Pick<
    SessionExercise,
    "done" | "exerciseId" | "exerciseName" | "restSec"
  >[];
  /** Epoch milliseconds; defaults to `Date.now`. */
  now?: () => number;
  /** Called inside the Start press (the beep also unlocks audio here). */
  onStart?: () => void;
  /** Called once when a run reaches zero, with the run's end time. */
  onEnd?: (endsAt: number) => void;
}

function labelText(idle: RestIdleState, runName: string | null): string {
  if (runName !== null) {
    return `Rest for ${runName}`;
  }
  if (idle.kind === "all-done") {
    return "All exercises done";
  }
  return idle.kind === "no-rest"
    ? `No rest for ${idle.exerciseName}`
    : `Rest for ${idle.exerciseName}`;
}

/** While mounted, a focused control stops above the bar, not under it. */
function useScrollPaddingAboveBar() {
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("scroll-padding-bottom", REST_TIMER_RESERVED_SPACE);
    return () => {
      root.style.removeProperty("scroll-padding-bottom");
    };
  }, []);
}

/**
 * The rest timer: fixed to the bottom of the screen in every state, one
 * button that starts and stops (docs/features/rest-timer-countdown.md).
 */
export default function RestTimerBar({
  exercises,
  now,
  onStart,
  onEnd,
}: RestTimerBarProps) {
  const idle = restIdleState(exercises);
  const beep = useRestBeep({ now, onStart, onEnd });
  const { state, seconds, toggle } = useRestTimer({ idle, now, ...beep });
  const notice = useWakeLock(state, now);
  useScrollPaddingAboveBar();

  const running = state.phase === "running";
  const over = state.phase === "over";
  const digitsColor = running
    ? colors.text
    : over
      ? colors.accentWorkouts
      : colors.textMuted;
  const runName = state.phase === "idle" ? null : state.exerciseName;

  return (
    // A `group`, not a `region`: two existing tests count the screen's
    // `region`s, and the Brief keeps them unchanged (criterion 6).
    <div role="group" aria-label="Rest timer" style={restTimerBarStyle}>
      <p style={restTimerLabelStyle}>{labelText(idle, runName)}</p>
      <p
        role="status"
        style={{ ...restTimerStatusStyle, color: colors.accentWorkouts }}
      >
        {over ? "Rest over" : ""}
      </p>
      <div style={restTimerRowStyle}>
        <span
          role="timer"
          aria-label="Rest time left"
          style={restTimerDigitsStyle(digitsColor)}
        >
          {formatRestClock(seconds)}
        </span>
        <RestTimerButton
          running={running}
          unavailable={!running && idle.kind !== "ready"}
          onPress={toggle}
        />
      </div>
      <p aria-live="polite" style={restTimerNoticeStyle}>
        {notice}
      </p>
    </div>
  );
}
