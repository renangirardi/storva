import {
  isDeleteBlocked,
  type ExerciseDeleteBlockers,
} from "@/lib/domain/exerciseDeleteBlockers";
import { findExerciseDeleteBlockers } from "./findExerciseDeleteBlockers";
import type { StorvaDatabase } from "./storvaDatabase";

export type DeleteExerciseResult =
  | { status: "deleted" }
  | { status: "not-found" }
  | { status: "blocked"; blockers: ExerciseDeleteBlockers };

/**
 * Permanently deletes an exercise unless a workout or the in-progress session
 * uses it. The check and the delete share one transaction over all three
 * stores, so a workout or session added in another window in between cannot
 * be missed. Finished sessions are left untouched; their `exerciseId` may
 * dangle.
 */
export async function deleteExercise(
  db: StorvaDatabase,
  exerciseId: string,
): Promise<DeleteExerciseResult> {
  return db.transaction(
    "rw",
    [db.exercises, db.workouts, db.workoutSessions],
    async () => {
      if (!(await db.exercises.get(exerciseId))) {
        return { status: "not-found" } as const;
      }
      const blockers = await findExerciseDeleteBlockers(db, exerciseId);
      if (isDeleteBlocked(blockers)) {
        return { status: "blocked", blockers } as const;
      }
      await db.exercises.delete(exerciseId);
      return { status: "deleted" } as const;
    },
  );
}
