import type { StorvaDatabase } from "./storvaDatabase";

/** The ids among `ids` that no muscle group has. Call inside a transaction. */
export async function findMissingMuscleGroupIds(
  db: StorvaDatabase,
  ids: readonly string[],
): Promise<string[]> {
  const groups = await db.muscleGroups.bulkGet([...ids]);
  return ids.filter((_, index) => groups[index] === undefined);
}
