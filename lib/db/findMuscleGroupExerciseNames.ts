import { unreadableExerciseReference } from "@/lib/domain/classifyExerciseRecord";
import { compareNames } from "@/lib/domain/compareNames";
import { isSameRecordKey } from "@/lib/domain/recordKeyId";
import { checkStoredExercise } from "./getExercise";
import type { StorvaDatabase } from "./storvaDatabase";

/**
 * One entry per exercise linked to a muscle group, A-Z: its name, or what
 * stands for one that can't be read. Reads `muscleGroupIds` as stored, so a
 * malformed value links nothing. The group's key may be of any type.
 */
export async function findMuscleGroupExerciseNames(
  db: StorvaDatabase,
  muscleGroupKey: IDBValidKey,
): Promise<string[]> {
  const exercises = await db.exercises.toArray();
  const linked = exercises.filter(
    ({ muscleGroupIds }) =>
      Array.isArray(muscleGroupIds) &&
      muscleGroupIds.some((id) => isSameRecordKey(id, muscleGroupKey)),
  );
  return linked
    .map((record) => {
      const checked = checkStoredExercise(record);
      return checked.readable
        ? checked.exercise.name
        : unreadableExerciseReference(checked.name);
    })
    .sort(compareNames);
}
