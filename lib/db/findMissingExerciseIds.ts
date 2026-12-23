import type { Exercise } from "@/lib/domain/exercise";
import type { StorvaDatabase } from "./storvaDatabase";

/**
 * The `exerciseIds` that have no exercise record, in the given order. Call it
 * inside the write transaction so an exercise deleted in another window
 * cannot slip through. `onFound` gets every record that does exist, in the
 * same order, so a caller can check them without reading again.
 */
export async function findMissingExerciseIds(
  db: StorvaDatabase,
  exerciseIds: readonly string[],
  onFound?: (record: Exercise, id: string) => void,
): Promise<string[]> {
  const found = await db.exercises.bulkGet([...exerciseIds]);
  return exerciseIds.filter((id, index) => {
    const record = found[index];
    if (record !== undefined) {
      onFound?.(record, id);
    }
    return record === undefined;
  });
}
