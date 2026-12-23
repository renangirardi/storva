import type { EntryFinishOutcome } from "@/lib/domain/formatFinishSummaryLine";
import { planEntryFinish } from "@/lib/domain/planEntryFinish";
import {
  SESSION_FINISHED,
  workoutSessionSchema,
  type FinishedBy,
  type InProgressSession,
  type SessionExercise,
} from "@/lib/domain/workoutSession";
import { logUnreadableSession } from "./logUnreadableSession";
import type { StorvaDatabase } from "./storvaDatabase";

/** Stores one entry's new defaults, if its exercise can take them. */
async function finishEntry(
  db: StorvaDatabase,
  entry: SessionExercise,
): Promise<EntryFinishOutcome> {
  const { exerciseId, exerciseName } = entry;
  const plan = planEntryFinish(await db.exercises.get(exerciseId), entry);
  if (plan.status === "unreadable-exercise") {
    logUnreadableSession(exerciseId, plan.issuePaths, "exercise");
  }
  if (plan.status !== "updated") {
    return { exerciseName, status: plan.status };
  }
  // Name, id, createdAt and the muscle groups are never written.
  await db.exercises.update(exerciseId, plan.changes);
  return { exerciseName, status: "updated", defaults: plan.defaults };
}

/**
 * The finish steps shared by `Finish` and an expiry (Feature Brief scope
 * items 8 and 9): writes each entry's new defaults, then marks the session
 * finished. Must run inside a transaction over `workout_sessions` and
 * `exercises`, so a failure anywhere leaves both untouched. The workout is
 * never read or written.
 */
export async function finishSessionRecord(
  db: StorvaDatabase,
  session: InProgressSession,
  now: Date,
  // Written with status and finishedAt (workout-history scope item 1).
  finishedBy: FinishedBy,
): Promise<EntryFinishOutcome[]> {
  // Checked before any exercise is read, so a bad session fails the finish
  // and is never reported as an unreadable exercise.
  const finished = workoutSessionSchema.parse({
    ...session,
    status: SESSION_FINISHED,
    finishedAt: now.toISOString(),
    finishedBy,
  });
  const outcomes: EntryFinishOutcome[] = [];
  for (const entry of session.exercises) {
    outcomes.push(await finishEntry(db, entry));
  }
  await db.workoutSessions.update(session.id, {
    status: finished.status,
    finishedAt: finished.finishedAt,
    finishedBy: finished.finishedBy,
  });
  return outcomes;
}
