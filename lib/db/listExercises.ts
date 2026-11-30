import type { Exercise } from "@/lib/domain/exercise";
import { sortExercisesByName } from "@/lib/domain/sortExercisesByName";
import type { StorvaDatabase } from "./storvaDatabase";

/** Every exercise, A-Z by name. Sorted in memory: `exercises` has no name index. */
export async function listExercises(db: StorvaDatabase): Promise<Exercise[]> {
  return sortExercisesByName(await db.exercises.toArray());
}
