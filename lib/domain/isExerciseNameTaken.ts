import type { Exercise } from "./exercise";
import { exerciseNameKey } from "./exerciseNameKey";

/**
 * `excludeId` is the exercise being edited, so renaming `Bench press` to
 * `Bench Press` is not a clash with itself.
 */
export function isExerciseNameTaken(
  exercises: readonly Pick<Exercise, "id" | "name">[],
  name: string,
  excludeId?: string,
): boolean {
  const key = exerciseNameKey(name);
  return exercises.some(
    (exercise) =>
      exercise.id !== excludeId && exerciseNameKey(exercise.name) === key,
  );
}
