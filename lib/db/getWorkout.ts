import type { Workout } from "@/lib/domain/workout";
import type { StorvaDatabase } from "./storvaDatabase";

/** `undefined` for an unknown id, including one deleted in another window. */
export async function getWorkout(
  db: StorvaDatabase,
  id: string,
): Promise<Workout | undefined> {
  return db.workouts.get(id);
}
