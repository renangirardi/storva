import type { Exercise } from "./exercise";

/** Shown in place of an exercise a workout item points at but that is gone. */
export const MISSING_EXERCISE_LABEL = "Missing exercise";

export interface ResolvedWorkoutItem<T extends { exerciseId: string }> {
  item: T;
  /** `undefined` when the exercise no longer exists (an import, or a race). */
  exercise: Exercise | undefined;
}

export function indexExercisesById(
  exercises: readonly Exercise[],
): ReadonlyMap<string, Exercise> {
  return new Map(exercises.map((exercise) => [exercise.id, exercise]));
}

/** Pairs each item with its exercise, keeping the workout's order. */
export function resolveWorkoutItems<T extends { exerciseId: string }>(
  items: readonly T[],
  exercisesById: ReadonlyMap<string, Exercise>,
): ResolvedWorkoutItem<T>[] {
  return items.map((item) => ({
    item,
    exercise: exercisesById.get(item.exerciseId),
  }));
}

export function exerciseLabel(
  exercise: Pick<Exercise, "name"> | undefined,
): string {
  return exercise?.name ?? MISSING_EXERCISE_LABEL;
}

/** The `exerciseId`s, in order, whose exercise no longer exists. */
export function missingExerciseIds(
  items: readonly { exerciseId: string }[],
  exercisesById: ReadonlyMap<string, unknown>,
): string[] {
  return items
    .map((item) => item.exerciseId)
    .filter((exerciseId) => !exercisesById.has(exerciseId));
}
