import { dataTables } from "./dataTables";
import type { StorvaDatabase } from "./storvaDatabase";

/**
 * Everything a backup holds, unchecked and in primary-key order. One read
 * transaction over the four data stores, so the result never mixes two states.
 * `meta` is device state and is never read for a backup.
 */
export function readBackupRecords(db: StorvaDatabase) {
  return db.transaction("r", dataTables(db), async () => {
    const [exercises, workouts, workoutSessions, muscleGroups] =
      await Promise.all([
        db.exercises.toArray(),
        db.workouts.toArray(),
        db.workoutSessions.toArray(),
        db.muscleGroups.toArray(),
      ]);
    return { exercises, workouts, workoutSessions, muscleGroups };
  });
}
