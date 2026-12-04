import { computeUpdatedDefaults } from "@/lib/domain/computeUpdatedDefaults";
import { exerciseSchema } from "@/lib/domain/exercise";
import type { EntryFinishOutcome } from "@/lib/domain/formatFinishSummaryLine";
import {
  SESSION_FINISHED,
  workoutSessionSchema,
  type FinishedBy,
  type InProgressSession,
} from "@/lib/domain/workoutSession";
import type { StorvaDatabase } from "./storvaDatabase";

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
  const outcomes: EntryFinishOutcome[] = [];
  for (const entry of session.exercises) {
    const { exerciseName } = entry;
    const exercise = await db.exercises.get(entry.exerciseId);
    if (!exercise) {
      outcomes.push({ exerciseName, status: "missing-exercise" });
      continue;
    }
    const result = computeUpdatedDefaults(exercise, entry);
    if (result.status !== "updated") {
      outcomes.push({ exerciseName, status: result.status });
      continue;
    }
    // Validated whole, so the write-back can never store a value the exercise
    // form would refuse. Name, id and createdAt are not written.
    const valid = exerciseSchema.parse({ ...exercise, ...result.defaults });
    await db.exercises.update(exercise.id, {
      measurement: valid.measurement,
      defaultRestSec: valid.defaultRestSec,
    });
    outcomes.push({
      exerciseName,
      status: "updated",
      defaults: {
        measurement: valid.measurement,
        defaultRestSec: valid.defaultRestSec,
      },
    });
  }

  const finished = workoutSessionSchema.parse({
    ...session,
    status: SESSION_FINISHED,
    finishedAt: now.toISOString(),
    finishedBy,
  });
  await db.workoutSessions.update(session.id, {
    status: finished.status,
    finishedAt: finished.finishedAt,
    finishedBy: finished.finishedBy,
  });
  return outcomes;
}
