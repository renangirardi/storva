import {
  exerciseSaveInputSchema,
  type Exercise,
  type ExerciseSaveInput,
} from "@/lib/domain/exercise";
import { isExerciseNameTaken } from "@/lib/domain/isExerciseNameTaken";
import { findMissingMuscleGroupIds } from "./findMissingMuscleGroupIds";
import { listExercises } from "./listExercises";
import type { StorvaDatabase } from "./storvaDatabase";

export type CreateExerciseResult =
  | { status: "created"; exercise: Exercise }
  | { status: "duplicate-name" }
  | { status: "missing-muscle-group" };

export interface CreateExerciseOptions {
  generateId?: () => string;
}

/**
 * Validates `input` with the domain save rule (throwing a `ZodError` if it is
 * invalid, e.g. no muscle group) and adds the exercise. The uniqueness check,
 * the muscle group check and the write share one transaction, so two windows
 * cannot both create the same name or link a group deleted meanwhile.
 */
export async function createExercise(
  db: StorvaDatabase,
  input: ExerciseSaveInput,
  { generateId = () => crypto.randomUUID() }: CreateExerciseOptions = {},
): Promise<CreateExerciseResult> {
  const valid = exerciseSaveInputSchema.parse(input);

  return db.transaction("rw", db.exercises, db.muscleGroups, async () => {
    // Readable ones only: a damaged record reserves no name.
    const existing = await listExercises(db);
    if (isExerciseNameTaken(existing, valid.name)) {
      return { status: "duplicate-name" } as const;
    }
    if (
      (await findMissingMuscleGroupIds(db, valid.muscleGroupIds)).length > 0
    ) {
      return { status: "missing-muscle-group" } as const;
    }
    const id = await db.exercises.add({ id: generateId(), ...valid });
    const exercise = await db.exercises.get(id);
    if (!exercise) {
      throw new Error("The created exercise could not be read back");
    }
    return { status: "created", exercise } as const;
  });
}
