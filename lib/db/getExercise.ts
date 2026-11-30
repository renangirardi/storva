import type { Exercise } from "@/lib/domain/exercise";
import type { StorvaDatabase } from "./storvaDatabase";

/** `undefined` for an unknown id, including one deleted in another window. */
export async function getExercise(
  db: StorvaDatabase,
  id: string,
): Promise<Exercise | undefined> {
  return db.exercises.get(id);
}
