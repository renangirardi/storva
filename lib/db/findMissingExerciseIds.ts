import type { StorvaDatabase } from "./storvaDatabase";

/**
 * The `exerciseIds` that have no exercise record, in the given order. Call it
 * inside the write transaction so an exercise deleted in another window
 * cannot slip through.
 */
export async function findMissingExerciseIds(
  db: StorvaDatabase,
  exerciseIds: readonly string[],
): Promise<string[]> {
  const found = await db.exercises.bulkGet([...exerciseIds]);
  return exerciseIds.filter((_, index) => found[index] === undefined);
}
