import {
  classifyHistoryRecord,
  isHistoryRecord,
  type HistoryEntry,
} from "@/lib/domain/historyEntry";
import { logUnreadableHistoryRecord } from "./logUnreadableRecord";
import type { StorvaDatabase } from "./storvaDatabase";

/**
 * One history entry by key (workout-history scope items 4-6): `undefined`
 * when no record has that key or the record is in progress.
 */
export async function getHistoryEntry(
  db: StorvaDatabase,
  id: string,
): Promise<HistoryEntry | undefined> {
  const record = await db.workoutSessions.get(id);
  if (!record || !isHistoryRecord(record)) {
    return undefined;
  }
  const entry = classifyHistoryRecord(id, record);
  if (!entry.readable) {
    logUnreadableHistoryRecord(id, entry);
  }
  return entry;
}
