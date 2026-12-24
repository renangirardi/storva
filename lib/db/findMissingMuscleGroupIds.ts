import { checkStoredMuscleGroup } from "./listMuscleGroups";
import type { StorvaDatabase } from "./storvaDatabase";

/**
 * The ids among `ids` that no readable muscle group has. Call inside a
 * transaction.
 */
export async function findMissingMuscleGroupIds(
  db: StorvaDatabase,
  ids: readonly string[],
): Promise<string[]> {
  const groups = await db.muscleGroups.bulkGet([...ids]);
  return ids.filter((_, index) => {
    const group = groups[index];
    return group === undefined || !checkStoredMuscleGroup(group).readable;
  });
}
