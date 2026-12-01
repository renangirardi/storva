import { isNameTaken } from "@/lib/domain/isNameTaken";
import {
  workoutInputSchema,
  type Workout,
  type WorkoutInput,
} from "@/lib/domain/workout";
import { findMissingExerciseIds } from "./findMissingExerciseIds";
import type { StorvaDatabase } from "./storvaDatabase";

export type CreateWorkoutResult =
  | { status: "created"; workout: Workout }
  | { status: "duplicate-name" }
  | { status: "missing-exercises"; exerciseIds: string[] };

export interface CreateWorkoutOptions {
  generateId?: () => string;
}

/**
 * Validates `input` with the domain schema (throwing a `ZodError` if it is
 * invalid) and adds the workout. Name uniqueness, the existence of every
 * exercise and the write share one transaction, so neither a second window's
 * workout nor an exercise deleted meanwhile can be missed.
 */
export async function createWorkout(
  db: StorvaDatabase,
  input: WorkoutInput,
  { generateId = () => crypto.randomUUID() }: CreateWorkoutOptions = {},
): Promise<CreateWorkoutResult> {
  const valid = workoutInputSchema.parse(input);

  return db.transaction("rw", [db.workouts, db.exercises], async () => {
    if (isNameTaken(await db.workouts.toArray(), valid.name)) {
      return { status: "duplicate-name" } as const;
    }
    const missing = await findMissingExerciseIds(
      db,
      valid.items.map((item) => item.exerciseId),
    );
    if (missing.length > 0) {
      return { status: "missing-exercises", exerciseIds: missing } as const;
    }
    const id = await db.workouts.add({ id: generateId(), ...valid });
    const workout = await db.workouts.get(id);
    if (!workout) {
      throw new Error("The created workout could not be read back");
    }
    return { status: "created", workout } as const;
  });
}
