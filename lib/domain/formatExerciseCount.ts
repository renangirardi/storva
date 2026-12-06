/**
 * `1 exercise`, `5 exercises`: the count alone, for Home's workout rows
 * (`home-workout-exercise-count`). Other features may reuse it but not
 * change its wording.
 */
export function formatExerciseCount(count: number): string {
  return `${count} ${count === 1 ? "exercise" : "exercises"}`;
}
