import type { SessionExercise } from "./workoutSession";

export interface SessionSetProgress {
  done: number;
  total: number;
}

/**
 * Sets done across the whole session (session-progress-bar, Scope item 1).
 * Counts stored set flags only: an entry's own `done` flag does not count.
 */
export function sessionSetProgress(
  exercises: readonly Pick<SessionExercise, "sets">[],
): SessionSetProgress {
  let done = 0;
  let total = 0;
  for (const entry of exercises) {
    total += entry.sets.length;
    done += entry.sets.filter((set) => set.done).length;
  }
  return { done, total };
}
