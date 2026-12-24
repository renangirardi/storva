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

/** The data lists with their names in the UI, in the order they are shown. */
export const BACKUP_STORE_TITLES: readonly [
  store: keyof BackupData,
  title: string,
][] = [
  ["exercises", "Exercises"],
  ["workouts", "Workouts"],
  ["workoutSessions", "Training sessions"],
  ["muscleGroups", "Muscle groups"],
];

/** The list a schema path such as `data.workouts.0.name` points into. */
export function storeOfIssuePath(path: string): keyof BackupData | undefined {
  const [root, store] = path.split(".");
  if (root !== "data") {
    return undefined;
  }
  return BACKUP_STORE_TITLES.find(([name]) => name === store)?.[0];
}
