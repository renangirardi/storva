import { sortByName } from "@/lib/domain/sortByName";
import type { Workout } from "@/lib/domain/workout";
import type { StorvaDatabase } from "./storvaDatabase";

/**
 * Every workout, A-Z by name. Sorted in memory: `workouts` has no name index
 * (Feature Brief Open question 11).
 */
export async function listWorkouts(db: StorvaDatabase): Promise<Workout[]> {
  return sortByName(await db.workouts.toArray());
}
