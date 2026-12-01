/**
 * Whether `record` is the in-progress session of workout `workoutId`. Only
 * `status` and `workoutId` are read: the rest of the session shape belongs to
 * `workout-session`, which must write `workoutId` on every session it starts.
 */
export function isInProgressSessionOf(
  record: object,
  workoutId: string,
): boolean {
  return (
    "status" in record &&
    record.status === "in-progress" &&
    "workoutId" in record &&
    record.workoutId === workoutId
  );
}

export const WORKOUT_IN_PROGRESS_DELETE_MESSAGE =
  "This workout is in progress. Finish or discard it first.";

export const WORKOUT_IN_PROGRESS_NOTE =
  "This workout is in progress. Changes apply the next time you start it.";

export function deleteWorkoutConfirmationMessage(workoutName: string): string {
  return `Delete "${workoutName}"? This can't be undone. Past sessions of this workout stay in your history.`;
}
