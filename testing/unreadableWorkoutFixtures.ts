import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { loadExercise } from "./exerciseFixtures";
import {
  addRawExercises,
  withNullMeasurement,
} from "./unreadableExerciseFixtures";
import { storedWorkout } from "./workoutFixtures";

/**
 * The unreadable-exercise-in-workouts Brief's `Push day`: null-measurement
 * `Bench press`, then a valid `Squat`.
 */
export async function seedUnreadablePushDay(db: StorvaDatabase) {
  const bench = loadExercise("Bench press");
  const squat = loadExercise("Squat");
  const record = withNullMeasurement(bench);
  await addRawExercises(db, record, squat);
  const pushDay = storedWorkout("Push day", [bench.id, squat.id]);
  await db.workouts.add(pushDay);
  return { bench, squat, record, pushDay };
}
