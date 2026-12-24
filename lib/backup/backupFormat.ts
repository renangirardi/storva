import type { Exercise } from "@/lib/domain/exercise";
import type { MuscleGroup } from "@/lib/domain/muscleGroup";
import type { Workout } from "@/lib/domain/workout";
import type { WorkoutSession } from "@/lib/domain/workoutSession";

// Format v1 of the backup file (ADR 0008; data-export scope item 1). Any field
// added to or changed in an exported record raises the version, so older code
// refuses the file instead of dropping data.
export const BACKUP_FORMAT = "storva-export";
export const BACKUP_SCHEMA_VERSION = 1;

export interface BackupData {
  exercises: Exercise[];
  workouts: Workout[];
  workoutSessions: WorkoutSession[];
  muscleGroups: MuscleGroup[];
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  schemaVersion: typeof BACKUP_SCHEMA_VERSION;
  /** ISO 8601 UTC `Z`: when the export was asked for. */
  exportedAt: string;
  appVersion: string;
  data: BackupData;
}
