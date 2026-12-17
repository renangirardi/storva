import { findCurrentExerciseIndex } from "./findCurrentExerciseIndex";
import type { SessionExercise } from "./workoutSession";

// The rest timer's rules (docs/features/rest-timer-countdown.md, Scope
// item 1; ADR 0009). Pure: `now` is epoch milliseconds, passed in.

const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;

/** When a rest started at `now` ends. */
export function restEndsAt(now: number, restSec: number): number {
  return now + restSec * MS_PER_SECOND;
}

/**
 * Whole seconds left, rounded up and clamped to `0..restSec` of the run, so a
 * device clock set back never shows more than the rest started with.
 */
export function remainingRestSeconds(
  endsAt: number,
  now: number,
  restSec: number,
): number {
  const remaining = Math.ceil((endsAt - now) / MS_PER_SECOND);
  return Math.min(Math.max(remaining, 0), restSec);
}

/** `m:ss`: minutes unpadded, seconds always two digits. */
export function formatRestClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export type RestIdleState =
  | { kind: "ready"; exerciseId: string; exerciseName: string; restSec: number }
  | { kind: "no-rest"; exerciseId: string; exerciseName: string }
  | { kind: "all-done" };

/** What the bar shows when no run is going, from the stored exercises. */
export function restIdleState(
  exercises: readonly Pick<
    SessionExercise,
    "done" | "exerciseId" | "exerciseName" | "restSec"
  >[],
): RestIdleState {
  const index = findCurrentExerciseIndex(exercises);
  const current = exercises[index];
  if (!current) {
    return { kind: "all-done" };
  }
  const { exerciseId, exerciseName, restSec } = current;
  return restSec > 0
    ? { kind: "ready", exerciseId, exerciseName, restSec }
    : { kind: "no-rest", exerciseId, exerciseName };
}

/** The current exercise's id, or `null` when every entry is done. */
export function restIdleExerciseId(state: RestIdleState): string | null {
  return state.kind === "all-done" ? null : state.exerciseId;
}

interface RunTarget {
  exerciseId: string;
  exerciseName: string;
}

export type RestTimerState =
  | { phase: "idle" }
  | ({ phase: "running"; endsAt: number; restSec: number } & RunTarget)
  | ({
      phase: "over";
      /** The current exercise when the run ended; a change clears "over". */
      currentId: string | null;
    } & RunTarget);

export const REST_IDLE: RestTimerState = { phase: "idle" };

/** Start is allowed only when the current exercise has a rest; else idle. */
export function startRest(idle: RestIdleState, now: number): RestTimerState {
  if (idle.kind !== "ready") {
    return REST_IDLE;
  }
  return {
    phase: "running",
    endsAt: restEndsAt(now, idle.restSec),
    restSec: idle.restSec,
    exerciseId: idle.exerciseId,
    exerciseName: idle.exerciseName,
  };
}

/**
 * One tick of a run: the same run while time is left, "over" (recording the
 * current exercise) once it reaches zero. Any other state is unchanged.
 */
export function tickRest(
  state: RestTimerState,
  now: number,
  currentId: string | null,
): RestTimerState {
  if (state.phase !== "running") {
    return state;
  }
  if (remainingRestSeconds(state.endsAt, now, state.restSec) > 0) {
    return state;
  }
  return {
    phase: "over",
    exerciseId: state.exerciseId,
    exerciseName: state.exerciseName,
    currentId,
  };
}

/** "Rest over" ends when the current exercise changes. */
export function isRestOverStale(
  state: RestTimerState,
  currentId: string | null,
): boolean {
  return state.phase === "over" && state.currentId !== currentId;
}

/**
 * Whether the end-of-rest beep plays (docs/features/rest-timer-beep.md,
 * Scope item 3): the page is visible now and was not hidden since `endsAt`.
 */
export function shouldBeepAtEnd(
  endsAt: number,
  visibleSince: number,
  visibleNow: boolean,
): boolean {
  return visibleNow && visibleSince <= endsAt;
}

/**
 * Whether the screen wake lock should be held (docs/features/
 * rest-timer-wake-lock.md, Scope item 2): a run before its end, page visible.
 */
export function shouldHoldWakeLock(
  state: RestTimerState,
  now: number,
  visible: boolean,
): boolean {
  return state.phase === "running" && now < state.endsAt && visible;
}

export type WakeLockOutcome = "unsupported" | "refused" | "held" | "pending";

export const WAKE_LOCK_UNSUPPORTED_NOTICE =
  "Can't keep the screen on in this browser";
export const WAKE_LOCK_REFUSED_NOTICE = "Can't keep the screen on right now";

/** The notice for a lock outcome; empty when there is nothing to say. */
export function wakeLockNotice(outcome: WakeLockOutcome): string {
  if (outcome === "unsupported") {
    return WAKE_LOCK_UNSUPPORTED_NOTICE;
  }
  return outcome === "refused" ? WAKE_LOCK_REFUSED_NOTICE : "";
}
