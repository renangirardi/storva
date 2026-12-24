import {
  classifyHistoryRecord,
  isHistoryRecord,
} from "@/lib/domain/historyEntry";
import type { MuscleGroup } from "@/lib/domain/muscleGroup";
import type { StoredExerciseLinks } from "@/lib/domain/trainingFrequency";
import type { FinishedSession } from "@/lib/domain/workoutSession";
import { readMuscleGroupLibrary } from "./listMuscleGroups";
import { logUnreadableHistoryRecord } from "./logUnreadableRecord";
import type { StorvaDatabase } from "./storvaDatabase";

export interface TrainingFrequencyRecords {
  /** Readable finished sessions, whatever their date. */
  sessions: FinishedSession[];
  unreadable: number;
  /** As stored: a malformed record is read for `id` and `muscleGroupIds` only. */
  exercises: StoredExerciseLinks[];
  /** The readable groups, A-Z. */
  groups: MuscleGroup[];
  unreadableGroups: number;
}

/**
 * Everything the progress figures need, in one read transaction
 * (progress-dashboard scope item 2). History records are read as history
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
        .filter(isHistoryRecord)
        .each((record, { primaryKey }) => {
          const entry = classifyHistoryRecord(primaryKey, record);
          if (entry.readable) {
            sessions.push(entry.session);
            return;
          }
          unreadable += 1;
          logUnreadableHistoryRecord(primaryKey, entry);
        });
      const exercises = await db.exercises.toArray();
      const groups = await readMuscleGroupLibrary(db);
      return {
        sessions,
        unreadable,
        exercises,
        groups: groups.readable,
        unreadableGroups: groups.unreadable.length,
      };
    },
  );
}
