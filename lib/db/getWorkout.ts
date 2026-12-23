import type { ClassifiedWorkout } from "@/lib/domain/classifyWorkoutRecord";
import { checkStoredWorkout } from "./listWorkouts";
import type { StorvaDatabase } from "./storvaDatabase";

/** `undefined` for an unknown id, including one deleted in another window. */
export async function getWorkout(
  db: StorvaDatabase,
  id: string,
): Promise<ClassifiedWorkout | undefined> {
  const record = await db.workouts.get(id);
  return record && checkStoredWorkout(record);
}
