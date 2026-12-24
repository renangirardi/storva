import { dataTables } from "./dataTables";
import { hasInProgressSession } from "./hasInProgressSession";
import type { StorvaDatabase } from "./storvaDatabase";

/**
 * What an import would replace, counted without checking any record, so
 * unreadable ones are included. One read transaction, so it is one state.
 */
export function readDeviceData(db: StorvaDatabase) {
  return db.transaction("r", dataTables(db), async () => {
    const [exercises, workouts, workoutSessions, muscleGroups] =
      await Promise.all([
        db.exercises.count(),
        db.workouts.count(),
        db.workoutSessions.count(),
        db.muscleGroups.count(),
      ]);
    return {
      counts: { exercises, workouts, workoutSessions, muscleGroups },
      workoutInProgress: await hasInProgressSession(db),
    };
  });
}
