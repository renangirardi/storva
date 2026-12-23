import { isSameRecordKey } from "./recordKeyId";

/**
 * Whether `record` is the in-progress session of workout `workoutId`. Only
 * `status` and `workoutId` are read: the rest of the session shape belongs to
 * `workout-session`, which must write `workoutId` on every session it starts.
 */
export function isInProgressSessionOf(
  record: object,
  workoutId: IDBValidKey,
): boolean {
  return (
    "status" in record &&
    record.status === "in-progress" &&
    "workoutId" in record &&
    isSameRecordKey(record.workoutId, workoutId)
  );
}

export const WORKOUT_IN_PROGRESS_DELETE_MESSAGE =
  "This workout is in progress. Finish or discard it first.";

export const WORKOUT_IN_PROGRESS_NOTE =
  "This workout is in progress. Changes apply the next time you start it.";

/** `workoutName` is absent for an unreadable workout without a usable name. */
export function deleteWorkoutConfirmationMessage(
  workoutName: string | undefined,
): string {
  const question =
    workoutName === undefined
      ? "Delete the workout that can't be read?"
      : `Delete "${workoutName}"?`;
  return `${question} This can't be undone. Past sessions of this workout stay in your history.`;
}

export const WORKOUT_DELETE_FAILED_MESSAGE =
  "Couldn't delete the workout. Try again.";
