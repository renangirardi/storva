import type { IndexableType } from "dexie";
import {
  classifyInProgressRecord,
  type UnreadableSessionDetails,
} from "@/lib/domain/classifyInProgressRecord";
import type { InProgressSession } from "@/lib/domain/workoutSession";
import { isInProgressSession } from "./hasInProgressSession";
import { logUnreadableSession } from "./logUnreadableSession";
import type { StorvaDatabase } from "./storvaDatabase";

export interface UnreadableSession extends UnreadableSessionDetails {
  /** The stored primary key, unchanged: it may not even be a string. */
  key: IndexableType;
}

export interface InProgressSessions {
  /** The first readable session in key order. */
  readable: InProgressSession | undefined;
  /** In key order. */
  unreadable: UnreadableSession[];
}

/**
 * Every in-progress record, each checked on its own so an unreadable one
 * never hides a readable one. A database error rejects; it is never reported
 * as an unreadable record.
 */
export async function getInProgressSessions(
  db: StorvaDatabase,
): Promise<InProgressSessions> {
  const result: InProgressSessions = { readable: undefined, unreadable: [] };
  await db.workoutSessions
    .filter(isInProgressSession)
    .each((record, { primaryKey }) => {
      const classified = classifyInProgressRecord(record);
      if (classified.readable) {
        result.readable ??= classified.session;
        return;
      }
      logUnreadableSession(primaryKey, classified.issuePaths);
      result.unreadable.push({ key: primaryKey, ...classified.details });
    });
  return result;
}
