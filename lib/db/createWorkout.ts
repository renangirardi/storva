import { isNameTaken } from "@/lib/domain/isNameTaken";
import type { UnusableExercises } from "@/lib/domain/validateWorkoutForm";
import {
  workoutInputSchema,
  type Workout,
  type WorkoutInput,
} from "@/lib/domain/workout";
import { checkWorkoutExercises } from "./checkWorkoutExercises";
import type { StorvaDatabase } from "./storvaDatabase";

export type CreateWorkoutResult =
  | { status: "created"; workout: Workout }
  | { status: "duplicate-name" }
  | UnusableExercises;

export interface CreateWorkoutOptions {
  generateId?: () => string;
}

/**
 * Validates `input` with the domain schema (throwing a `ZodError` if it is
 * invalid) and adds the workout. Name uniqueness, the check of every exercise
 * and the write share one transaction, so neither a second window's workout
 * nor an exercise deleted or damaged meanwhile can be missed.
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
    const refusal = await checkWorkoutExercises(
      db,
      valid.items.map((item) => item.exerciseId),
    );
    if (refusal) {
      return refusal;
    }
    const id = await db.workouts.add({ id: generateId(), ...valid });
    const workout = await db.workouts.get(id);
    if (!workout) {
      throw new Error("The created workout could not be read back");
    }
    return { status: "created", workout } as const;
  });
}
