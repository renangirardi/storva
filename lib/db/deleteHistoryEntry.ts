import { isFinishedRecord } from "@/lib/domain/historyEntry";
import type { StorvaDatabase } from "./storvaDatabase";

export type DeleteHistoryEntryResult =
  { status: "deleted" } | { status: "not-found" };

/**
 * Deletes one finished record (workout-history scope item 9), readable or
 * not. One transaction over `workout_sessions` only re-reads the record, so
 * a record already gone, or no longer finished, is left alone. Exercise
 * defaults, workouts and `meta` are never read or written.
 */
export async function deleteHistoryEntry(
  db: StorvaDatabase,
  id: string,
): Promise<DeleteHistoryEntryResult> {
  return db.transaction("rw", db.workoutSessions, async () => {
    const record = await db.workoutSessions.get(id);
    if (!record || !isFinishedRecord(record)) {
      return { status: "not-found" } as const;
    }
    await db.workoutSessions.delete(id);
    return { status: "deleted" } as const;
  });
}
