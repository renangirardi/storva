import {
  classifyHistoryRecord,
  isFinishedRecord,
  sortHistoryEntries,
  type HistoryEntry,
} from "@/lib/domain/historyEntry";
import { logUnreadableSession } from "./logUnreadableSession";
import type { StorvaDatabase } from "./storvaDatabase";

/**
 * Every finished record, in list order (workout-history scope items 3 and 6).
 * Each record is checked on its own, so an unreadable one never hides the
 * others. A database error rejects; it is never reported as unreadable.
 */
export async function listHistoryEntries(
  db: StorvaDatabase,
): Promise<HistoryEntry[]> {
  const entries: HistoryEntry[] = [];
  await db.workoutSessions
    .filter(isFinishedRecord)
    .each((record, { primaryKey }) => {
      const entry = classifyHistoryRecord(primaryKey, record);
      if (!entry.readable) {
        logUnreadableSession(primaryKey, entry.issuePaths, "finished");
      }
      entries.push(entry);
    });
  return sortHistoryEntries(entries);
}
