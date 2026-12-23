import type { IndexableType } from "dexie";
import {
  blockingWorkoutName,
  sortWorkoutNames,
  workoutUsesExercise,
  type ExerciseDeleteBlockers,
} from "@/lib/domain/exerciseDeleteBlockers";
import { isInProgressSession } from "./hasInProgressSession";
import { checkStoredWorkout } from "./listWorkouts";
import type { StorvaDatabase } from "./storvaDatabase";

/**
 * A workout blocks by its `items[].exerciseId`, readable or not; only the ones
 * that block are checked. Of a session only `status` and `exerciseIds` are
 * read. Finished sessions never block: history keeps its own snapshot of the
 * exercise. Call it inside a transaction over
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

  const checked = workouts.map(checkStoredWorkout);
  const unreadable = checked.filter((workout) => !workout.readable).length;

  return {
    workoutNames: sortWorkoutNames(checked.map(blockingWorkoutName)),
    inProgressSession: inProgress !== undefined,
    ...(unreadable > 0 && { unreadableWorkoutCount: unreadable }),
  };
}
