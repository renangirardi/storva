import type { EntryFinishOutcome } from "@/lib/domain/formatFinishSummaryLine";
import { inProgressSessionSchema } from "@/lib/domain/workoutSession";
import { finishSessionRecord } from "./finishSessionRecord";
import { isInProgressSession } from "./hasInProgressSession";
import type { StorvaDatabase } from "./storvaDatabase";

export type FinishWorkoutSessionResult =
  | { status: "finished"; outcomes: EntryFinishOutcome[] }
  | { status: "not-in-progress" };

/**
 * Finishes the session and writes the new exercise defaults in one
 * transaction (architecture 4.3). The session is re-read inside it, so a
 * second window's finish or discard, or a double tap, finishes it only once.
 */
export async function finishWorkoutSession(
  db: StorvaDatabase,
  sessionId: string,
  now: Date,
): Promise<FinishWorkoutSessionResult> {
  return db.transaction("rw", [db.workoutSessions, db.exercises], async () => {
    const record = await db.workoutSessions.get(sessionId);
    if (!record || !isInProgressSession(record)) {
      return { status: "not-in-progress" } as const;
    }
    const session = inProgressSessionSchema.parse(record);
    const outcomes = await finishSessionRecord(db, session, now, "finish");
    return { status: "finished", outcomes } as const;
  });
}
