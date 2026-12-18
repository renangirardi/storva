import { sortByName } from "@/lib/domain/sortByName";
import type { StorvaDatabase } from "./storvaDatabase";

/**
 * The names, A-Z, of the exercises linked to a muscle group. Reads
 * `muscleGroupIds` as stored, so a malformed value links nothing.
 */
export async function findMuscleGroupExerciseNames(
  db: StorvaDatabase,
  muscleGroupId: string,
): Promise<string[]> {
  const exercises = await db.exercises.toArray();
  const linked = exercises.filter(
    ({ muscleGroupIds }) =>
      Array.isArray(muscleGroupIds) && muscleGroupIds.includes(muscleGroupId),
  );
  return sortByName(linked).map(({ name }) => name);
}
