import type { Exercise } from "./exercise";
import { sortByName } from "./sortByName";

/** Returns a new array, A-Z by name, case-insensitive. */
export function sortExercisesByName<T extends Pick<Exercise, "name">>(
  exercises: readonly T[],
): T[] {
  return sortByName(exercises);
}
