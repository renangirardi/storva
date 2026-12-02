import type { IndexableType } from "dexie";
import { classifyInProgressRecord } from "@/lib/domain/classifyInProgressRecord";
import { isInProgressSession } from "./hasInProgressSession";
import type { StorvaDatabase } from "./storvaDatabase";

export type DiscardUnreadableSessionResult =
  { status: "discarded" } | { status: "not-unreadable" };

/**
 * Permanently deletes one unreadable in-progress record by its stored key
 * (Feature Brief scope item 9a). Re-checked inside the transaction: a record
 * that is gone, finished, or has become readable is left alone.
 */
export async function discardUnreadableSession(
  db: StorvaDatabase,
  key: IndexableType,
): Promise<DiscardUnreadableSessionResult> {
  // The typed table assumes string keys; a malformed record's may not be one.
  const sessions = db.table<object, IndexableType>(db.workoutSessions.name);
  return db.transaction("rw", db.workoutSessions, async () => {
    const record = await sessions.get(key);
    if (
      !record ||
      !isInProgressSession(record) ||
      classifyInProgressRecord(record).readable
    ) {
      return { status: "not-unreadable" } as const;
    }
    await sessions.delete(key);
    return { status: "discarded" } as const;
  });
}
