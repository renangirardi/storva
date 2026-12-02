import {
  inProgressSessionSchema,
  type InProgressSession,
} from "@/lib/domain/workoutSession";
import { isInProgressSession } from "./hasInProgressSession";
import type { StorvaDatabase } from "./storvaDatabase";

/**
 * The session as stored now, or `undefined` if it is no longer in progress.
 * Throws a `ZodError` if it can't be read.
 */
export async function readInProgressSession(
  db: StorvaDatabase,
  sessionId: string,
): Promise<InProgressSession | undefined> {
  const record = await db.workoutSessions.get(sessionId);
  return record && isInProgressSession(record)
    ? inProgressSessionSchema.parse(record)
    : undefined;
}
