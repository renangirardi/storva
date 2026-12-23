import { classifyExerciseRecord } from "@/lib/domain/classifyExerciseRecord";
import {
  isDeleteBlocked,
  type ExerciseDeleteBlockers,
} from "@/lib/domain/exerciseDeleteBlockers";
import { findExerciseDeleteBlockers } from "./findExerciseDeleteBlockers";
import type { StorvaDatabase } from "./storvaDatabase";

export type DeleteExerciseResult =
  | { status: "deleted" }
  | { status: "not-found" }
  | { status: "blocked"; blockers: ExerciseDeleteBlockers };

export type DeleteUnreadableExerciseResult =
  DeleteExerciseResult | { status: "readable" };

/**
 * The check and the delete share one transaction over all three stores, so a
 * change made in another window in between cannot be missed. `refuse` may keep
 * the stored record for a reason of its own.
 */
async function deleteUnlessUsed<Refusal>(
  db: StorvaDatabase,
  key: IDBValidKey,
  refuse: (record: object) => Refusal | undefined,
): Promise<DeleteExerciseResult | Refusal> {
  // Typed as a string key; a damaged record may be stored under another type.
  const exerciseKey = key as string;
  return db.transaction(
    "rw",
    [db.exercises, db.workouts, db.workoutSessions],
    async () => {
      const record = await db.exercises.get(exerciseKey);
      if (!record) {
        return { status: "not-found" } as const;
      }
      const refusal = refuse(record);
      if (refusal !== undefined) {
        return refusal;
      }
      const blockers = await findExerciseDeleteBlockers(db, key);
      if (isDeleteBlocked(blockers)) {
        return { status: "blocked", blockers } as const;
      }
      await db.exercises.delete(exerciseKey);
      return { status: "deleted" } as const;
    },
  );
}

/**
 * Permanently deletes an exercise unless a workout or the in-progress session
 * uses it. Finished sessions are left untouched; their `exerciseId` may
 * dangle.
 */
export async function deleteExercise(
  db: StorvaDatabase,
  exerciseId: string,
): Promise<DeleteExerciseResult> {
  return deleteUnlessUsed<never>(db, exerciseId, () => undefined);
}

/**
 * The same delete for an exercise listed as unreadable, by its stored key. A
 * record that can be read by now is kept (unreadable-exercise-list scope 7).
 */
export async function deleteUnreadableExercise(
  db: StorvaDatabase,
  key: IDBValidKey,
): Promise<DeleteUnreadableExerciseResult> {
  return deleteUnlessUsed(db, key, (record) =>
    classifyExerciseRecord(record).readable
      ? ({ status: "readable" } as const)
      : undefined,
  );
}
