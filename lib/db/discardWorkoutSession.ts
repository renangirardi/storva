import { isInProgressSession } from "./hasInProgressSession";
import type { StorvaDatabase } from "./storvaDatabase";

export type DiscardWorkoutSessionResult =
  { status: "discarded" } | { status: "not-in-progress" };

/**
 * Permanently deletes an in-progress session (Feature Brief scope item 7). A
 * finished session is history and is never deleted here, even if another
 * window finished it a moment ago. No exercise is touched.
 */
export async function discardWorkoutSession(
  db: StorvaDatabase,
  sessionId: string,
): Promise<DiscardWorkoutSessionResult> {
  return db.transaction("rw", db.workoutSessions, async () => {
    const record = await db.workoutSessions.get(sessionId);
    if (!record || !isInProgressSession(record)) {
      return { status: "not-in-progress" } as const;
    }
    await db.workoutSessions.delete(sessionId);
    return { status: "discarded" } as const;
  });
}
