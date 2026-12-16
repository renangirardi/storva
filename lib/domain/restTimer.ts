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
