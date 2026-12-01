import type { Exercise } from "./exercise";
import { isNameTaken } from "./isNameTaken";

/**
 * `excludeId` is the exercise being edited, so renaming `Bench press` to
 * `Bench Press` is not a clash with itself.
 */
export function isExerciseNameTaken(
  exercises: readonly Pick<Exercise, "id" | "name">[],
  name: string,
  excludeId?: string,
): boolean {
  return isNameTaken(exercises, name, excludeId);
}
