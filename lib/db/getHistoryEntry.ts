import {
  classifyHistoryRecord,
  isFinishedRecord,
  type HistoryEntry,
} from "@/lib/domain/historyEntry";
import { logUnreadableSession } from "./logUnreadableSession";
import type { StorvaDatabase } from "./storvaDatabase";

/**
 * One history entry by key (workout-history scope items 4-6): `undefined`
 * when no record has that key or the record is not finished.
 */
export async function getHistoryEntry(
  db: StorvaDatabase,
  id: string,
): Promise<HistoryEntry | undefined> {
  const record = await db.workoutSessions.get(id);
  if (!record || !isFinishedRecord(record)) {
    return undefined;
  }
  const entry = classifyHistoryRecord(id, record);
  if (!entry.readable) {
    logUnreadableSession(id, entry.issuePaths, "finished");
  }
  return entry;
}
