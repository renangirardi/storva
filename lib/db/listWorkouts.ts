import {
  classifyWorkoutRecord,
  sortUnreadableWorkouts,
  type ClassifiedWorkout,
  type UnreadableWorkout,
} from "@/lib/domain/classifyWorkoutRecord";
import { sortByName } from "@/lib/domain/sortByName";
import type { Workout } from "@/lib/domain/workout";
import { logUnreadableRecord } from "./logUnreadableRecord";
import type { StorvaDatabase } from "./storvaDatabase";

export interface WorkoutLibrary {
  /** A-Z by name, each exactly as stored. */
  readable: Workout[];
  unreadable: UnreadableWorkout[];
}

/** `classifyWorkoutRecord`, logging a record that can't be read. */
export function checkStoredWorkout(record: object): ClassifiedWorkout {
  const classified = classifyWorkoutRecord(record);
  if (!classified.readable) {
    logUnreadableRecord(classified.key, classified.issuePaths, "workout");
  }
  return classified;
}

/**
 * Every workout, each checked on its own so an unreadable one never hides the
 * others. A database error rejects; it is never reported as unreadable.
 * Sorted in memory: `workouts` has no name index.
 */
export async function readWorkoutLibrary(
  db: StorvaDatabase,
): Promise<WorkoutLibrary> {
  const readable: Workout[] = [];
  const unreadable: UnreadableWorkout[] = [];
  for (const record of await db.workouts.toArray()) {
    const classified = checkStoredWorkout(record);
    if (classified.readable) {
      readable.push(classified.workout);
      continue;
    }
    const { key, name } = classified;
    unreadable.push({ key, name });
  }
  return {
    readable: sortByName(readable),
    unreadable: sortUnreadableWorkouts(unreadable),
  };
}

/** The readable workouts, A-Z by name. */
export async function listWorkouts(db: StorvaDatabase): Promise<Workout[]> {
  return (await readWorkoutLibrary(db)).readable;
}
