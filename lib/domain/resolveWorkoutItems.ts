import { UNREADABLE_EXERCISE_TEXT } from "./classifyExerciseRecord";
import type { Exercise } from "./exercise";

/** Shown for a workout item whose exercise no longer exists. */
export const MISSING_EXERCISE_LABEL = "Missing exercise";

export interface ResolvedWorkoutItem<T extends { exerciseId: string }> {
  item: T;
  /** `undefined` when the exercise is gone (an import, or a race) or can't be read. */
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

/** What a workout needs of the library to tell its items apart. */
export interface ExerciseLookup {
  /** The readable exercises. */
  exercisesById: ReadonlyMap<string, Exercise>;
  /** The stored keys of the exercises that can't be read. */
  unreadableIds: ReadonlySet<unknown>;
}

export function indexExerciseLibrary(library: {
  readable: readonly Exercise[];
  unreadable: readonly { key: unknown }[];
}): ExerciseLookup {
  return {
    exercisesById: indexExercisesById(library.readable),
    unreadableIds: new Set(library.unreadable.map(({ key }) => key)),
  };
}

/**
 * The exercise's name; without a readable exercise, whether a record exists
 * that can't be read decides between the two fixed labels.
 */
export function exerciseLabel(
  exercise: Pick<Exercise, "name"> | undefined,
  isUnreadable = false,
): string {
  if (exercise) {
    return exercise.name;
  }
  return isUnreadable ? UNREADABLE_EXERCISE_TEXT.label : MISSING_EXERCISE_LABEL;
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
