import type { UnusableExercises } from "@/lib/domain/validateWorkoutForm";
import { findMissingExerciseIds } from "./findMissingExerciseIds";
import { checkStoredExercise } from "./getExercise";
import type { StorvaDatabase } from "./storvaDatabase";

/**
 * Why a workout of these exercises can't be written: some have no record, or a
 * record that can't be read. `undefined` when all can be used. Call it inside
 * the write transaction so a change in another window cannot slip through.
 */
export async function checkWorkoutExercises(
  db: StorvaDatabase,
  exerciseIds: readonly string[],
): Promise<UnusableExercises | undefined> {
  const missingIds = await findMissingExerciseIds(db, exerciseIds);
  const records = await db.exercises.bulkGet([...exerciseIds]);
  const unreadableIds = exerciseIds.filter((_, index) => {
    const record = records[index];
    return record !== undefined && !checkStoredExercise(record).readable;
  });
  if (unreadableIds.length > 0) {
    return { status: "unreadable-exercises", unreadableIds, missingIds };
  }
  return missingIds.length > 0
    ? { status: "missing-exercises", exerciseIds: missingIds }
    : undefined;
}
