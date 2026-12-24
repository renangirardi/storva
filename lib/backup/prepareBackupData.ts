import type { z } from "zod";
import { safeSessionDetails } from "@/lib/domain/classifyInProgressRecord";
import { exerciseNameSchema, exerciseSchema } from "@/lib/domain/exercise";
import { isFinishedRecord, isHistoryRecord } from "@/lib/domain/historyEntry";
import {
  muscleGroupNameSchema,
  muscleGroupSchema,
} from "@/lib/domain/muscleGroup";
import { workoutNameSchema, workoutSchema } from "@/lib/domain/workout";
import { workoutSessionSchema } from "@/lib/domain/workoutSession";
import type { BackupData } from "./backupFormat";

/** The four data stores as read: any stored record, in primary-key order. */
export type StoredBackupRecords = Record<keyof BackupData, readonly object[]>;

/** A record too damaged to go into the backup. */
export interface LeftOutRecord {
  store: keyof BackupData;
  /** The stored primary key, unchanged; for logging, never shown. */
  key: IDBValidKey;
  issuePaths: string[];
  /** The stored name, only when it passes the name rule. */
  name: string | undefined;
  /** Sessions only: the start, only when it is a usable date. */
  startedAt?: string;
  logType:
    | "exercise"
    | "workout"
    | "muscle-group"
    | "in-progress"
    | "finished"
    | "unknown-status";
}

export interface PreparedBackup {
  data: BackupData;
  leftOut: LeftOutRecord[];
  /** Names of records that go in without their damaged optional field. */
  withoutMuscleGroups: string[];
  withoutArchivedAt: string[];
}

interface Failure {
  record: object;
  issuePaths: string[];
}

/**
 * Checks each record against its full schema. One that fails only because of
 * `optionalField` passes without it (data-export scope item 4).
 */
function checkRecords<T>(
  records: readonly object[],
  schema: z.ZodType<T>,
  optionalField?: string,
) {
  const kept: T[] = [];
  const stripped: T[] = [];
  const failed: Failure[] = [];
  for (const record of records) {
    const parsed = schema.safeParse(record);
    if (parsed.success) {
      kept.push(parsed.data);
      continue;
    }
    if (optionalField !== undefined) {
      const copy: Record<string, unknown> = { ...record };
      delete copy[optionalField];
      const repaired = schema.safeParse(copy);
      if (repaired.success) {
        kept.push(repaired.data);
        stripped.push(repaired.data);
        continue;
      }
    }
    const paths = parsed.error.issues.map((issue) =>
      issue.path.map(String).join("."),
    );
    failed.push({ record, issuePaths: [...new Set(paths)] });
  }
  return { kept, stripped, failed };
}

function named(
  store: "exercises" | "workouts" | "muscleGroups",
  logType: LeftOutRecord["logType"],
  nameSchema: z.ZodType<string>,
  failed: readonly Failure[],
): LeftOutRecord[] {
  return failed.map(({ record, issuePaths }) => {
    // The table's key path is `id`, so a stored record's `id` is its key.
    const { id, name } = record as { id: IDBValidKey; name?: unknown };
    const shown = nameSchema.safeParse(name);
    return {
      store,
      key: id,
      issuePaths,
      logType,
      name: shown.success ? shown.data : undefined,
    };
  });
}

function sessions(failed: readonly Failure[]): LeftOutRecord[] {
  return failed.map(({ record, issuePaths }) => {
    const { workoutName, startedAt } = safeSessionDetails(record);
    const historyType = isFinishedRecord(record)
      ? "finished"
      : "unknown-status";
    return {
      store: "workoutSessions",
      key: (record as { id: IDBValidKey }).id,
      issuePaths,
      logType: isHistoryRecord(record) ? historyType : "in-progress",
      name: workoutName,
      startedAt,
    };
  });
}

/**
 * Splits the stored records into what the backup can hold and what it can't.
 * Records come out as their schema returns them, so unknown fields are dropped.
 * Never changes the records given.
 */
export function prepareBackupData(
  records: StoredBackupRecords,
): PreparedBackup {
  const exercises = checkRecords(
    records.exercises,
    exerciseSchema,
    "muscleGroupIds",
  );
  const workouts = checkRecords(records.workouts, workoutSchema, "archivedAt");
  const history = checkRecords(records.workoutSessions, workoutSessionSchema);
  const groups = checkRecords(records.muscleGroups, muscleGroupSchema);
  return {
    data: {
      exercises: exercises.kept,
      workouts: workouts.kept,
      workoutSessions: history.kept,
      muscleGroups: groups.kept,
    },
    leftOut: [
      ...named("exercises", "exercise", exerciseNameSchema, exercises.failed),
      ...named("workouts", "workout", workoutNameSchema, workouts.failed),
      ...sessions(history.failed),
      ...named(
        "muscleGroups",
        "muscle-group",
        muscleGroupNameSchema,
        groups.failed,
      ),
    ],
    withoutMuscleGroups: exercises.stripped.map(({ name }) => name),
    withoutArchivedAt: workouts.stripped.map(({ name }) => name),
  };
}
