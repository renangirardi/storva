import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { Workout } from "@/lib/domain/workout";
import { fixtureId, loadExercise } from "./exerciseFixtures";
import { putRawRecord } from "./rawIndexedDb";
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

/** A valid workout with its `items` removed, stored under its own fresh id. */
export function withoutItems(name: unknown, id: unknown = fixtureId()) {
  const record: Record<string, unknown> = { ...storedWorkout("x", []) };
  delete record.items;
  return { ...record, id, name } as never;
}

/**
 * The unreadable-workout-list Brief's first state of criterion 2: `Legs`
 * (valid, with `Squat`), `Push day` without `items`, and a workout whose name
 * is `{}`. The damaged ones are written first, so the order is not theirs.
 */
export async function seedDamagedLibrary(db: StorvaDatabase) {
  const squat = loadExercise("Squat");
  await db.exercises.add(squat);
  const pushDayId = fixtureId();
  const unnamedId = fixtureId();
  await db.workouts.add(withoutItems({}, unnamedId));
  await db.workouts.add(withoutItems("Push day", pushDayId));
  const legs = storedWorkout("Legs", [squat.id]);
  await db.workouts.add(legs);
  return { squat, legs, pushDayId, unnamedId };
}

/** The unreadable-workout-editing Brief's fixture: `Push day` and `Legs`. */
export async function seedPlan(db: StorvaDatabase) {
  const bench = loadExercise("Bench press");
  const squat = loadExercise("Squat");
  await db.exercises.bulkAdd([bench, squat]);
  const pushDay = storedWorkout("Push day", [bench.id, squat.id]);
  const legs = storedWorkout("Legs", [squat.id]);
  await db.workouts.bulkAdd([pushDay, legs]);
  return { bench, squat, pushDay, legs };
}

/** `workout` with its `items` removed. */
export function noItems(workout: Workout): Record<string, unknown> {
  const record: Record<string, unknown> = { ...workout };
  delete record.items;
  return record;
}

/** Another window's write, with its change notification. */
export async function writeElsewhere(
  db: StorvaDatabase,
  record: object,
): Promise<void> {
  await db.table("workouts").put(record);
}

/** A write this window has not heard of yet: live reads stay stale. */
export function writeUnseen(db: StorvaDatabase, record: object) {
  return putRawRecord(db.name, "workouts", record as Record<string, unknown>);
}
