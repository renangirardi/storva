import {
  classifyExerciseRecord,
  type ClassifiedExercise,
} from "@/lib/domain/classifyExerciseRecord";
import { logUnreadableRecord } from "./logUnreadableRecord";
import type { StorvaDatabase } from "./storvaDatabase";

/** Applies the readability rule to a stored record, logging a failure. */
export function checkStoredExercise(record: object): ClassifiedExercise {
  const classified = classifyExerciseRecord(record);
  if (!classified.readable) {
    logUnreadableRecord(classified.key, classified.issuePaths, "exercise");
  }
  return classified;
}

/** `undefined` for an unknown id, including one deleted in another window. */
export async function getExercise(
  db: StorvaDatabase,
  id: string,
): Promise<ClassifiedExercise | undefined> {
  const record = await db.exercises.get(id);
  return record && checkStoredExercise(record);
}
