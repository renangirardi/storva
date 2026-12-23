import { UNREADABLE_EXERCISE_TEXT } from "./classifyExerciseRecord";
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
  exerciseId: IDBValidKey,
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

/**
 * The blocked messages for an exercise that can't be read: a workout shows it
 * under another label, so the workouts message is followed by that label
 * (unreadable-exercise-list scope item 7).
 */
export function describeUnreadableDeleteBlockers(
  blockers: ExerciseDeleteBlockers,
): string[] {
  const messages = describeDeleteBlockers(blockers);
  if (blockers.workoutNames.length > 0) {
    messages.splice(
      1,
      0,
      `It shows there as "${UNREADABLE_EXERCISE_TEXT.label}".`,
    );
  }
  return messages;
}

/** `exerciseName` is absent for an unreadable exercise without a usable name. */
export function deleteConfirmationMessage(
  exerciseName: string | undefined,
): string {
  const question =
    exerciseName === undefined
      ? "Delete the exercise that can't be read?"
      : `Delete "${exerciseName}"?`;
  return `${question} This can't be undone. Past workouts in your history keep showing it.`;
}

export const DELETE_FAILED_MESSAGE = "Couldn't delete the exercise. Try again.";
