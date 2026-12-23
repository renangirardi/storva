import { isInProgressSessionOf } from "@/lib/domain/workoutDeleteBlockers";
import type { StorvaDatabase } from "./storvaDatabase";

/**
 * Whether a session of this workout is running. Filters `workout_sessions` in
 * memory (no `workoutId` index, Feature Brief Open question 11). Call it
 * inside a transaction over `workout_sessions` when the result guards a write.
 */
export async function isWorkoutInProgress(
  db: StorvaDatabase,
  workoutId: IDBValidKey,
): Promise<boolean> {
  const session = await db.workoutSessions
    .filter((record) => isInProgressSessionOf(record, workoutId))
    .first();
  return session !== undefined;
}
