import { compareNames } from "./compareNames";

/** What stops an exercise from being deleted (Feature Brief scope item 7). */
export interface ExerciseDeleteBlockers {
  /** Names of the workouts that use the exercise, A-Z. */
  workoutNames: readonly string[];
  inProgressSession: boolean;
}

export function isDeleteBlocked(blockers: ExerciseDeleteBlockers): boolean {
  return blockers.workoutNames.length > 0 || blockers.inProgressSession;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * The contract `workout-management` must honour: a workout uses an exercise
 * when one of its `items` has that `exerciseId`. Only `items[].exerciseId` is
 * read; the workout schema belongs to that feature, so anything else in the
 * record is ignored rather than validated here.
 */
export function workoutUsesExercise(
  workout: object,
  exerciseId: string,
): boolean {
  const items = "items" in workout ? workout.items : undefined;
  return (
    Array.isArray(items) &&
    items.some((item) => isObject(item) && item.exerciseId === exerciseId)
  );
}

/** A workout record's `name`, or an empty string when it has none. */
export function workoutNameOf(workout: object): string {
  return "name" in workout && typeof workout.name === "string"
    ? workout.name
    : "";
}

export function sortWorkoutNames(names: readonly string[]): string[] {
  return [...names].sort(compareNames);
}

/** One message per reason, in the order the Feature Brief lists them. */
export function describeDeleteBlockers(
  blockers: ExerciseDeleteBlockers,
): string[] {
  const messages: string[] = [];
  if (blockers.workoutNames.length > 0) {
    messages.push(
      `This exercise is used by these workouts: ${blockers.workoutNames.join(", ")}. Remove it from them first.`,
    );
  }
  if (blockers.inProgressSession) {
    messages.push(
      "This exercise is part of the workout in progress. Finish or discard that workout first.",
    );
  }
  return messages;
}

export function deleteConfirmationMessage(exerciseName: string): string {
  return `Delete "${exerciseName}"? This can't be undone. Past workouts in your history keep showing it.`;
}
