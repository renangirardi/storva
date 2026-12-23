import { classifyWorkoutRecord } from "@/lib/domain/classifyWorkoutRecord";
import { isWorkoutInProgress } from "./isWorkoutInProgress";
import type { StorvaDatabase } from "./storvaDatabase";

export type DeleteWorkoutResult =
  { status: "deleted" } | { status: "not-found" } | { status: "in-progress" };

export type DeleteUnreadableWorkoutResult =
  DeleteWorkoutResult | { status: "readable" };

/**
 * The check and the delete share one transaction, so a session started in
 * another window in between cannot be missed. `refuse` may keep the stored
 * record for a reason of its own. Sessions (history) and exercises are never
 * written; a finished session's `workoutId` may dangle.
 */
async function deleteUnlessInProgress<Refusal>(
  db: StorvaDatabase,
  key: IDBValidKey,
  refuse: (record: object) => Refusal | undefined,
): Promise<DeleteWorkoutResult | Refusal> {
  // Typed as a string key; a damaged record may be stored under another type.
  const workoutKey = key as string;
  return db.transaction("rw", [db.workouts, db.workoutSessions], async () => {
    const record = await db.workouts.get(workoutKey);
    if (!record) {
      return { status: "not-found" } as const;
    }
    const refusal = refuse(record);
    if (refusal !== undefined) {
      return refusal;
    }
    if (await isWorkoutInProgress(db, key)) {
      return { status: "in-progress" } as const;
    }
    await db.workouts.delete(workoutKey);
    return { status: "deleted" } as const;
  });
}

/** Permanently deletes a workout unless its session is in progress. */
export async function deleteWorkout(
  db: StorvaDatabase,
  workoutId: string,
): Promise<DeleteWorkoutResult> {
  return deleteUnlessInProgress<never>(db, workoutId, () => undefined);
}

/**
 * The same delete for a workout listed as unreadable, by its stored key. A
 * record that can be read by now is kept (unreadable-workout-list scope 6).
 */
export async function deleteUnreadableWorkout(
  db: StorvaDatabase,
  key: IDBValidKey,
): Promise<DeleteUnreadableWorkoutResult> {
  return deleteUnlessInProgress(db, key, (record) =>
    classifyWorkoutRecord(record).readable
      ? ({ status: "readable" } as const)
      : undefined,
  );
}
