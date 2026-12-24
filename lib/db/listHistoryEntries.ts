import {
  classifyHistoryRecord,
  isHistoryRecord,
  sortHistoryEntries,
  type HistoryEntry,
} from "@/lib/domain/historyEntry";
import { logUnreadableHistoryRecord } from "./logUnreadableRecord";
import type { StorvaDatabase } from "./storvaDatabase";

/**
 * Every history record, in list order (workout-history scope items 3 and 6).
 * Each record is checked on its own, so an unreadable one never hides the
 * others. A database error rejects; it is never reported as unreadable.
 */
export async function listHistoryEntries(
  db: StorvaDatabase,
): Promise<HistoryEntry[]> {
  const entries: HistoryEntry[] = [];
  await db.workoutSessions
    .filter(isHistoryRecord)
    .each((record, { primaryKey }) => {
      const entry = classifyHistoryRecord(primaryKey, record);
      if (!entry.readable) {
        logUnreadableHistoryRecord(primaryKey, entry);
      }
      entries.push(entry);
    });
  return sortHistoryEntries(entries);
}
