import { isWorkoutInProgress } from "./isWorkoutInProgress";
import type { StorvaDatabase } from "./storvaDatabase";

export type DeleteWorkoutResult =
  { status: "deleted" } | { status: "not-found" } | { status: "in-progress" };

/**
 * Permanently deletes a workout unless its session is in progress. The check
 * and the delete share one transaction, so a session started in another
 * window in between cannot be missed. Sessions (history) and exercises are
 * never touched; a finished session's `workoutId` may dangle.
 */
export async function deleteWorkout(
  db: StorvaDatabase,
  workoutId: string,
): Promise<DeleteWorkoutResult> {
  return db.transaction("rw", [db.workouts, db.workoutSessions], async () => {
    if (!(await db.workouts.get(workoutId))) {
      return { status: "not-found" } as const;
    }
    if (await isWorkoutInProgress(db, workoutId)) {
      return { status: "in-progress" } as const;
    }
    await db.workouts.delete(workoutId);
    return { status: "deleted" } as const;
  });
}
