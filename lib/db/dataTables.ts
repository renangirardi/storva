import type { StorvaDatabase } from "./storvaDatabase";

/** The four stores a backup holds and an import replaces; never `meta`. */
export function dataTables(db: StorvaDatabase) {
  return [db.exercises, db.workouts, db.workoutSessions, db.muscleGroups];
}
