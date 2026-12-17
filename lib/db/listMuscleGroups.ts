import type { MuscleGroup } from "@/lib/domain/muscleGroup";
import { sortByName } from "@/lib/domain/sortByName";
import type { StorvaDatabase } from "./storvaDatabase";

/** Every muscle group, A-Z by name. Sorted in memory: no name index. */
export async function listMuscleGroups(
  db: StorvaDatabase,
): Promise<MuscleGroup[]> {
  return sortByName(await db.muscleGroups.toArray());
}
