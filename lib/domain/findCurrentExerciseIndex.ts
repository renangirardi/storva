import type { SessionExercise } from "./workoutSession";

/**
 * The index of the session's current exercise
 * (docs/features/session-current-exercise-focus.md, Scope item 1): the first
 * entry, in session order, whose own `done` flag is `false`, or `-1` when
 * every entry is done or there is none. Only the entry's flag counts, not its
 * sets'. It reads the stored record, never drafts, and keeps no state.
 */
export function findCurrentExerciseIndex(
  exercises: readonly Pick<SessionExercise, "done">[],
): number {
  return exercises.findIndex((entry) => !entry.done);
}
