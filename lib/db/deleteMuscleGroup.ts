import { findMuscleGroupExerciseNames } from "./findMuscleGroupExerciseNames";
import type { StorvaDatabase } from "./storvaDatabase";

export type DeleteMuscleGroupResult =
  | { status: "deleted" }
  | { status: "not-found" }
  | { status: "in-use"; exerciseNames: string[] };

/**
 * Permanently deletes a muscle group, unless an exercise is linked to it
 * (`in-use`, with each one's name, or how an unreadable one is referred to,
 * sorted A-Z). The one place a group is deleted; the check and the delete share one transaction, so an exercise
 * linked in another window is seen.
 */
export async function deleteMuscleGroup(
  db: StorvaDatabase,
  id: string,
): Promise<DeleteMuscleGroupResult> {
  return db.transaction("rw", db.muscleGroups, db.exercises, async () => {
    if (!(await db.muscleGroups.get(id))) {
      return { status: "not-found" } as const;
    }
    const exerciseNames = await findMuscleGroupExerciseNames(db, id);
    if (exerciseNames.length > 0) {
      return { status: "in-use", exerciseNames } as const;
    }
    await db.muscleGroups.delete(id);
    return { status: "deleted" } as const;
  });
}
