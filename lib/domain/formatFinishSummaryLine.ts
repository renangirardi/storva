import type { ExerciseDefaults } from "./computeUpdatedDefaults";
import { formatExerciseSummary } from "./formatExerciseSummary";

/** What finishing did to one entry's exercise, in session order. */
export type EntryFinishOutcome =
  | { exerciseName: string; status: "updated"; defaults: ExerciseDefaults }
  | {
      exerciseName: string;
      status:
        | "no-done-sets"
        | "missing-exercise"
        | "kind-changed"
        | "unreadable-exercise";
    };

const UNCHANGED_REASONS = {
  "no-done-sets": "no sets done",
  "missing-exercise": "exercise no longer exists",
  "kind-changed": "exercise type changed",
} as const;

/**
 * One line of the `Workout saved.` summary (Feature Brief scope item 8), e.g.
 * `Bench press: 12 kg x 8 reps · rest 120s` or
 * `Running: no sets done, defaults unchanged`.
 */
export function formatFinishSummaryLine(outcome: EntryFinishOutcome): string {
  if (outcome.status === "updated") {
    return `${outcome.exerciseName}: ${formatExerciseSummary(outcome.defaults)}`;
  }
  if (outcome.status === "unreadable-exercise") {
    return `${outcome.exerciseName}: defaults not updated, the exercise can't be read.`;
  }
  return `${outcome.exerciseName}: ${UNCHANGED_REASONS[outcome.status]}, defaults unchanged`;
}
