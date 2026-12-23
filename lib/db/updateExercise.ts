import {
  exerciseSaveInputSchema,
  type Exercise,
  type ExerciseSaveInput,
  type Measurement,
} from "@/lib/domain/exercise";
import type { UnreadableExercise } from "@/lib/domain/classifyExerciseRecord";
import { isExerciseNameTaken } from "@/lib/domain/isExerciseNameTaken";
import { checkStoredExercise } from "./getExercise";
import { listExercises } from "./listExercises";
import { findMissingMuscleGroupIds } from "./findMissingMuscleGroupIds";
import type { StorvaDatabase } from "./storvaDatabase";

export type UpdateExerciseResult =
  | { status: "updated"; exercise: Exercise }
  | { status: "not-found" }
  | { status: "unreadable"; exercise: UnreadableExercise }
  | { status: "duplicate-name" }
  | { status: "kind-changed" }
  | { status: "missing-muscle-group" };

function isSameMeasurement(a: Measurement, b: Measurement): boolean {
  if (a.kind === "load" && b.kind === "load") {
    return (
      a.defaultLoadKg === b.defaultLoadKg && a.defaultReps === b.defaultReps
    );
  }
  if (a.kind === "duration" && b.kind === "duration") {
    return a.defaultDurationSec === b.defaultDurationSec;
  }
  return false;
}

function isSameGroupSet(stored: unknown, chosen: readonly string[]): boolean {
  return (
    Array.isArray(stored) &&
    stored.length === chosen.length &&
    chosen.every((id) => stored.includes(id))
  );
}

/**
 * Validates `input` with the domain save rule (throwing a `ZodError` if it is
 * invalid) and replaces the exercise's name, defaults, rest and muscle groups. `id`,
 * `createdAt` and the measurement kind never change. A stored record that can't
 * be read is refused first (`unreadable`) and left as it is. A different kind is
 * refused (`kind-changed`), because the kind is fixed at creation. A save
 * with nothing changed (groups compared as a set) writes nothing, so `updatedAt` stays put.
 */
export async function updateExercise(
  db: StorvaDatabase,
  id: string,
  input: ExerciseSaveInput,
): Promise<UpdateExerciseResult> {
  const valid = exerciseSaveInputSchema.parse(input);

  return db.transaction("rw", db.exercises, db.muscleGroups, async () => {
    const current = await db.exercises.get(id);
    if (!current) {
      return { status: "not-found" } as const;
    }
    // Checked before anything else about the record is read.
    const stored = checkStoredExercise(current);
    if (!stored.readable) {
      const { key, name } = stored;
      return { status: "unreadable", exercise: { key, name } } as const;
    }
    if (current.measurement.kind !== valid.measurement.kind) {
      return { status: "kind-changed" } as const;
    }
    const existing = await listExercises(db);
    if (isExerciseNameTaken(existing, valid.name, id)) {
      return { status: "duplicate-name" } as const;
    }
    if (
      (await findMissingMuscleGroupIds(db, valid.muscleGroupIds)).length > 0
    ) {
      return { status: "missing-muscle-group" } as const;
    }
    const unchanged =
      current.name === valid.name &&
      current.defaultRestSec === valid.defaultRestSec &&
      isSameGroupSet(current.muscleGroupIds, valid.muscleGroupIds) &&
      isSameMeasurement(current.measurement, valid.measurement);
    if (!unchanged) {
      await db.exercises.update(id, {
        name: valid.name,
        measurement: valid.measurement,
        defaultRestSec: valid.defaultRestSec,
        muscleGroupIds: valid.muscleGroupIds,
      });
    }
    const exercise = await db.exercises.get(id);
    if (!exercise) {
      throw new Error("The updated exercise could not be read back");
    }
    return { status: "updated", exercise } as const;
  });
}
