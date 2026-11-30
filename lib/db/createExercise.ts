import {
  exerciseInputSchema,
  type Exercise,
  type ExerciseInput,
} from "@/lib/domain/exercise";
import { isExerciseNameTaken } from "@/lib/domain/isExerciseNameTaken";
import type { StorvaDatabase } from "./storvaDatabase";

export type CreateExerciseResult =
  { status: "created"; exercise: Exercise } | { status: "duplicate-name" };

export interface CreateExerciseOptions {
  generateId?: () => string;
}

/**
 * Validates `input` with the domain schema (throwing a `ZodError` if it is
 * invalid) and adds the exercise. The uniqueness check and the write share
 * one transaction, so two windows cannot both create the same name.
 */
export async function createExercise(
  db: StorvaDatabase,
  input: ExerciseInput,
  { generateId = () => crypto.randomUUID() }: CreateExerciseOptions = {},
): Promise<CreateExerciseResult> {
  const valid = exerciseInputSchema.parse(input);

  return db.transaction("rw", db.exercises, async () => {
    const existing = await db.exercises.toArray();
    if (isExerciseNameTaken(existing, valid.name)) {
      return { status: "duplicate-name" } as const;
    }
    const id = await db.exercises.add({ id: generateId(), ...valid });
    const exercise = await db.exercises.get(id);
    if (!exercise) {
      throw new Error("The created exercise could not be read back");
    }
    return { status: "created", exercise } as const;
  });
}
