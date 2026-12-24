import {
  classifyHistoryRecord,
  isHistoryRecord,
} from "@/lib/domain/historyEntry";
import type { StorvaDatabase } from "./storvaDatabase";

export type DeleteHistoryEntryResult =
  { status: "deleted" } | { status: "not-found" };

export type DeleteUnreadableHistoryEntryResult =
  DeleteHistoryEntryResult | { status: "readable" };

/**
 * One transaction over `workout_sessions` only re-reads the record, so a
 * record already gone, or in progress by now, is left alone. `refuse` may keep
 * the stored record for a reason of its own. Exercise defaults, workouts and
 * `meta` are never read or written.
 */
async function deleteIfInHistory<Refusal>(
  db: StorvaDatabase,
  key: IDBValidKey,
  refuse: (record: object) => Refusal | undefined,
): Promise<DeleteHistoryEntryResult | Refusal> {
  // Typed as a string key; a damaged record may be stored under another type.
  const sessionKey = key as string;
  return db.transaction("rw", db.workoutSessions, async () => {
    const record = await db.workoutSessions.get(sessionKey);
    if (!record || !isHistoryRecord(record)) {
      return { status: "not-found" } as const;
    }
    const refusal = refuse(record);
    if (refusal !== undefined) {
      return refusal;
    }
    await db.workoutSessions.delete(sessionKey);
    return { status: "deleted" } as const;
  });
}

/** Deletes one history record (workout-history scope item 9). */
export async function deleteHistoryEntry(
  db: StorvaDatabase,
  key: IDBValidKey,
): Promise<DeleteHistoryEntryResult> {
  return deleteIfInHistory<never>(db, key, () => undefined);
}

/**
 * The same delete for an entry shown as unreadable, by its stored key. A
 * record that can be read by now is kept (unreadable-session-records scope 6).
 */
export async function deleteUnreadableHistoryEntry(
  db: StorvaDatabase,
  key: IDBValidKey,
): Promise<DeleteUnreadableHistoryEntryResult> {
  return deleteIfInHistory(db, key, (record) =>
    classifyHistoryRecord(key, record).readable
      ? ({ status: "readable" } as const)
      : undefined,
  );
}
