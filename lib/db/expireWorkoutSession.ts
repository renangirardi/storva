import {
  isSessionExpired,
  sessionExpiryOutcome,
} from "@/lib/domain/isSessionExpired";
import type { SessionExpiryNotice } from "@/lib/domain/sessionExpiryNotice";
import { finishSessionRecord } from "./finishSessionRecord";
import { getInProgressSession } from "./getInProgressSession";
import { SESSION_EXPIRY_NOTICE_META_KEY } from "./getSessionExpiryNotice";
import type { StorvaDatabase } from "./storvaDatabase";

export type ExpireWorkoutSessionResult =
  | { status: "not-expired" }
  | { status: "expired"; notice: SessionExpiryNotice };

/**
 * Ends an in-progress session started on an earlier local date (Feature
 * Brief scope item 9): finished through the normal finish path when a set is
 * done, deleted otherwise, and the outcome stored as Home's notice. One
 * transaction re-reads the session, so of two windows checking at once only
 * one ends it, and a failure writes neither the outcome nor the notice.
 */
export async function expireWorkoutSession(
  db: StorvaDatabase,
  now: Date,
): Promise<ExpireWorkoutSessionResult> {
  return db.transaction(
    "rw",
    [db.workoutSessions, db.exercises, db.meta],
    async () => {
      const session = await getInProgressSession(db);
      if (!session || !isSessionExpired(session.startedAt, now)) {
        return { status: "not-expired" } as const;
      }
      const outcome = sessionExpiryOutcome(session);
      if (outcome === "finished") {
        await finishSessionRecord(db, session, now, "expiry");
      } else {
        await db.workoutSessions.delete(session.id);
      }
      const notice: SessionExpiryNotice = {
        outcome,
        workoutName: session.workoutName,
        startedAt: session.startedAt,
      };
      await db.meta.put({ key: SESSION_EXPIRY_NOTICE_META_KEY, value: notice });
      return { status: "expired", notice } as const;
    },
  );
}
