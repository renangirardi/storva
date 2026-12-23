import {
  sortUnreadableExercises,
  type UnreadableExercise,
} from "@/lib/domain/classifyExerciseRecord";
import type { Exercise } from "@/lib/domain/exercise";
import { sortExercisesByName } from "@/lib/domain/sortExercisesByName";
import { checkStoredExercise } from "./getExercise";
import type { StorvaDatabase } from "./storvaDatabase";

export interface ExerciseLibrary {
  /** A-Z by name, each exactly as stored. */
  readable: Exercise[];
  unreadable: UnreadableExercise[];
}

/**
 * Every exercise, each checked on its own so an unreadable one never hides the
 * others. A database error rejects; it is never reported as unreadable.
 * Sorted in memory: `exercises` has no name index.
 */
export async function readExerciseLibrary(
  db: StorvaDatabase,
): Promise<ExerciseLibrary> {
  const readable: Exercise[] = [];
  const unreadable: UnreadableExercise[] = [];
  for (const record of await db.exercises.toArray()) {
    const classified = checkStoredExercise(record);
    if (classified.readable) {
      readable.push(classified.exercise);
      continue;
    }
    const { key, name } = classified;
    unreadable.push({ key, name });
  }
  return {
    readable: sortExercisesByName(readable),
    unreadable: sortUnreadableExercises(unreadable),
  };
}

/** The readable exercises, A-Z by name. */
export async function listExercises(db: StorvaDatabase): Promise<Exercise[]> {
  return (await readExerciseLibrary(db)).readable;
}
