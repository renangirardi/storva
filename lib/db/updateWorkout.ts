import type { UnreadableWorkout } from "@/lib/domain/classifyWorkoutRecord";
import { isNameTaken } from "@/lib/domain/isNameTaken";
import {
  workoutInputSchema,
  type Workout,
  type WorkoutInput,
  type WorkoutItem,
  type UnusableExercises,
} from "@/lib/domain/workout";
import { checkWorkoutExercises } from "./checkWorkoutExercises";
import { checkStoredWorkout, listWorkouts } from "./listWorkouts";
import type { StorvaDatabase } from "./storvaDatabase";

export type UpdateWorkoutResult =
  | { status: "updated"; workout: Workout }
  | { status: "not-found" }
  | { status: "unreadable"; workout: UnreadableWorkout }
  | { status: "duplicate-name" }
  | UnusableExercises;

function isSameItems(
  a: readonly WorkoutItem[],
  b: readonly WorkoutItem[],
): boolean {
  return (
    a.length === b.length &&
    a.every(
      (item, index) =>
        item.id === b[index].id &&
        item.exerciseId === b[index].exerciseId &&
        item.plannedSets === b[index].plannedSets,
    )
  );
}

/**
 * Validates `input` with the domain schema (throwing a `ZodError` if it is
 * invalid) and replaces the workout's name and items. `id` and `createdAt`
 * never change. A stored record that can't be read is refused first
 * (`unreadable`) and left as it is. A save with nothing changed writes nothing,
 * so `updatedAt` stays put. Only `workouts` is written: a running session works from its
 * own copy of the exercise list.
 */
export async function updateWorkout(
  db: StorvaDatabase,
  id: string,
  input: WorkoutInput,
): Promise<UpdateWorkoutResult> {
  const valid = workoutInputSchema.parse(input);

  return db.transaction("rw", [db.workouts, db.exercises], async () => {
    const current = await db.workouts.get(id);
    if (!current) {
      return { status: "not-found" } as const;
    }
    // Checked before anything else about the record is read.
    const stored = checkStoredWorkout(current);
    if (!stored.readable) {
      const { key, name } = stored;
      return { status: "unreadable", workout: { key, name } } as const;
    }
    // An unchanged name is never a clash: an import can leave two workouts
    // with the same name, and each must stay editable.
    if (
      valid.name !== current.name &&
      isNameTaken(await listWorkouts(db), valid.name, id)
    ) {
      return { status: "duplicate-name" } as const;
    }
    const refusal = await checkWorkoutExercises(
      db,
      valid.items.map((item) => item.exerciseId),
    );
    if (refusal) {
      return refusal;
    }
    const unchanged =
      current.name === valid.name && isSameItems(current.items, valid.items);
    if (!unchanged) {
      await db.workouts.update(id, { name: valid.name, items: valid.items });
    }
    const workout = await db.workouts.get(id);
    if (!workout) {
      throw new Error("The updated workout could not be read back");
    }
    return { status: "updated", workout } as const;
  });
}
