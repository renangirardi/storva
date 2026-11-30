import {
  exerciseInputSchema,
  type Exercise,
  type ExerciseInput,
  type Measurement,
} from "@/lib/domain/exercise";
import { isExerciseNameTaken } from "@/lib/domain/isExerciseNameTaken";
import type { StorvaDatabase } from "./storvaDatabase";

export type UpdateExerciseResult =
  | { status: "updated"; exercise: Exercise }
  | { status: "not-found" }
  | { status: "duplicate-name" }
  | { status: "kind-changed" };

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

/**
 * Validates `input` with the domain schema (throwing a `ZodError` if it is
 * invalid) and replaces the exercise's name, defaults and rest. `id`,
 * `createdAt` and the measurement kind never change; a different kind is
 * refused (`kind-changed`), because the kind is fixed at creation. A save
 * with nothing changed writes nothing, so `updatedAt` stays put.
 */
export async function updateExercise(
  db: StorvaDatabase,
  id: string,
  input: ExerciseInput,
): Promise<UpdateExerciseResult> {
  const valid = exerciseInputSchema.parse(input);

  return db.transaction("rw", db.exercises, async () => {
    const current = await db.exercises.get(id);
    if (!current) {
      return { status: "not-found" } as const;
    }
    if (current.measurement.kind !== valid.measurement.kind) {
      return { status: "kind-changed" } as const;
    }
    const existing = await db.exercises.toArray();
    if (isExerciseNameTaken(existing, valid.name, id)) {
      return { status: "duplicate-name" } as const;
    }
    const unchanged =
      current.name === valid.name &&
      current.defaultRestSec === valid.defaultRestSec &&
      isSameMeasurement(current.measurement, valid.measurement);
    if (!unchanged) {
      await db.exercises.update(id, {
        name: valid.name,
        measurement: valid.measurement,
        defaultRestSec: valid.defaultRestSec,
      });
    }
    const exercise = await db.exercises.get(id);
    if (!exercise) {
      throw new Error("The updated exercise could not be read back");
    }
    return { status: "updated", exercise } as const;
  });
}
