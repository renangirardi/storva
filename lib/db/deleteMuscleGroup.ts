import type { StorvaDatabase } from "./storvaDatabase";

export type DeleteMuscleGroupResult =
  { status: "deleted" } | { status: "not-found" };

/**
 * Permanently deletes a muscle group. The one place a group is deleted, so
 * `exercise-muscle-groups` can add its reference check inside this
 * transaction.
 */
export async function deleteMuscleGroup(
  db: StorvaDatabase,
  id: string,
): Promise<DeleteMuscleGroupResult> {
  return db.transaction("rw", db.muscleGroups, async () => {
    if (!(await db.muscleGroups.get(id))) {
      return { status: "not-found" } as const;
    }
    await db.muscleGroups.delete(id);
    return { status: "deleted" } as const;
  });
}
