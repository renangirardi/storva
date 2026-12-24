import { findMuscleGroupExerciseNames } from "./findMuscleGroupExerciseNames";
import { checkStoredMuscleGroup } from "./listMuscleGroups";
import type { StorvaDatabase } from "./storvaDatabase";

export type DeleteMuscleGroupResult =
  | { status: "deleted" }
  | { status: "not-found" }
  | { status: "in-use"; exerciseNames: string[] };

export type DeleteUnreadableMuscleGroupResult =
  DeleteMuscleGroupResult | { status: "readable" };

/**
 * The one place a group is deleted. The check and the delete share one
 * transaction, so an exercise linked in another window is seen. `refuse` may
 * keep the stored record for a reason of its own. Exercises are never written.
 */
async function deleteUnlessLinked<Refusal>(
  db: StorvaDatabase,
  key: IDBValidKey,
  refuse: (record: object) => Refusal | undefined,
): Promise<DeleteMuscleGroupResult | Refusal> {
  // Typed as a string key; a damaged record may be stored under another type.
  const groupKey = key as string;
  return db.transaction("rw", db.muscleGroups, db.exercises, async () => {
    const record = await db.muscleGroups.get(groupKey);
    if (!record) {
      return { status: "not-found" } as const;
    }
    const refusal = refuse(record);
    if (refusal !== undefined) {
      return refusal;
    }
    const exerciseNames = await findMuscleGroupExerciseNames(db, key);
    if (exerciseNames.length > 0) {
      return { status: "in-use", exerciseNames } as const;
    }
    await db.muscleGroups.delete(groupKey);
    return { status: "deleted" } as const;
  });
}

/**
 * Permanently deletes a muscle group, unless an exercise is linked to it
 * (`in-use`, with each one's name, or how an unreadable one is referred to,
 * sorted A-Z).
 */
export async function deleteMuscleGroup(
  db: StorvaDatabase,
  id: string,
): Promise<DeleteMuscleGroupResult> {
  return deleteUnlessLinked<never>(db, id, () => undefined);
}

/**
 * The same delete for a group listed as unreadable, by its stored key. A
 * record that can be read by now is kept (unreadable-muscle-group-records
 * scope item 4).
 */
export async function deleteUnreadableMuscleGroup(
  db: StorvaDatabase,
  key: IDBValidKey,
): Promise<DeleteUnreadableMuscleGroupResult> {
  return deleteUnlessLinked(db, key, (record) =>
    checkStoredMuscleGroup(record).readable
      ? ({ status: "readable" } as const)
      : undefined,
  );
}
