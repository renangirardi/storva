import type { IndexableType } from "dexie";
import {
  sortWorkoutNames,
  workoutNameOf,
  workoutUsesExercise,
  type ExerciseDeleteBlockers,
} from "@/lib/domain/exerciseDeleteBlockers";
import { isInProgressSession } from "./hasInProgressSession";
import type { StorvaDatabase } from "./storvaDatabase";

/**
 * Reads only `workouts[].name`, `workouts[].items[].exerciseId` and the
 * sessions' `status` and `exerciseIds`. Finished sessions never block: history
 * keeps its own snapshot of the exercise. Call it inside a transaction over
 * `workouts` and `workout_sessions` when the result guards a write.
 */
export async function findExerciseDeleteBlockers(
  db: StorvaDatabase,
  exerciseId: IDBValidKey,
): Promise<ExerciseDeleteBlockers> {
  const workouts = await db.workouts
    .filter((workout) => workoutUsesExercise(workout, exerciseId))
    .toArray();
  const inProgress = await db.workoutSessions
    .where("exerciseIds")
    .equals(exerciseId as IndexableType)
    .filter(isInProgressSession)
    .first();

  return {
    workoutNames: sortWorkoutNames(workouts.map(workoutNameOf)),
    inProgressSession: inProgress !== undefined,
  };
}
