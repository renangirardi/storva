import {
  classifyHistoryRecord,
  isFinishedRecord,
} from "@/lib/domain/historyEntry";
import type { MuscleGroup } from "@/lib/domain/muscleGroup";
import { sortByName } from "@/lib/domain/sortByName";
import type { StoredExerciseLinks } from "@/lib/domain/trainingFrequency";
import type { FinishedSession } from "@/lib/domain/workoutSession";
import { logUnreadableSession } from "./logUnreadableSession";
import type { StorvaDatabase } from "./storvaDatabase";

export interface TrainingFrequencyRecords {
  /** Readable finished sessions, whatever their date. */
  sessions: FinishedSession[];
  unreadable: number;
  /** As stored: a malformed record is read for `id` and `muscleGroupIds` only. */
  exercises: StoredExerciseLinks[];
  groups: MuscleGroup[];
}

/**
 * Everything the progress figures need, in one read transaction
 * (progress-dashboard scope item 2). Finished records are read as history
 * reads them. A database error rejects; it is never reported as unreadable.
 */
export function readTrainingFrequencyInputs(
  db: StorvaDatabase,
): Promise<TrainingFrequencyRecords> {
  return db.transaction(
    "r",
    [db.workoutSessions, db.exercises, db.muscleGroups],
    async () => {
      const sessions: FinishedSession[] = [];
      let unreadable = 0;
      await db.workoutSessions
        .filter(isFinishedRecord)
        .each((record, { primaryKey }) => {
          const entry = classifyHistoryRecord(primaryKey, record);
          if (entry.readable) {
            sessions.push(entry.session);
            return;
          }
          unreadable += 1;
          logUnreadableSession(primaryKey, entry.issuePaths, "finished");
        });
      const exercises = await db.exercises.toArray();
      const groups = sortByName(await db.muscleGroups.toArray());
      return { sessions, unreadable, exercises, groups };
    },
  );
}
