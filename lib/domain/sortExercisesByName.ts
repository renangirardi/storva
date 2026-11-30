import { compareNames } from "./compareNames";
import type { Exercise } from "./exercise";

/** Returns a new array, A-Z by name, case-insensitive. */
export function sortExercisesByName<T extends Pick<Exercise, "name">>(
  exercises: readonly T[],
): T[] {
  return [...exercises].sort((a, b) => compareNames(a.name, b.name));
}
