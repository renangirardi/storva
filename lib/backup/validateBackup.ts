import { z } from "zod";
import { exerciseSchema } from "@/lib/domain/exercise";
import { muscleGroupSchema } from "@/lib/domain/muscleGroup";
import { workoutSchema } from "@/lib/domain/workout";
import { workoutSessionSchema } from "@/lib/domain/workoutSession";
import {
  BACKUP_FORMAT,
  BACKUP_SCHEMA_VERSION,
  storeOfIssuePath,
  type BackupFile,
} from "./backupFormat";

export type BackupValidation =
  | { status: "valid"; backup: BackupFile }
  | {
      status: "not-a-backup" | "newer-version" | "damaged";
      /** Schema paths such as `data.exercises.0.name`; never stored values. */
      issuePaths: string[];
    };

const PATHS_PER_GROUP = 5;

/**
 * At most five paths for each record list and five for everything else, so
 * one badly damaged list never hides that another is damaged too.
 */
function limitPaths(paths: readonly string[]): string[] {
  const taken = new Map<string | undefined, number>();
  return paths.filter((path) => {
    const group = storeOfIssuePath(path);
    const count = taken.get(group) ?? 0;
    taken.set(group, count + 1);
    return count < PATHS_PER_GROUP;
  });
}

/** An array of records with no `id` twice. */
function recordList<T extends { id: string }>(record: z.ZodType<T>) {
  return z.array(record).superRefine((records, context) => {
    const seen = new Set<string>();
    records.forEach((item, index) => {
      if (seen.has(item?.id)) {
        context.addIssue({ code: "custom", path: [index, "id"] });
      }
      seen.add(item?.id);
    });
  });
}

const backupFileSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  schemaVersion: z.literal(BACKUP_SCHEMA_VERSION),
  exportedAt: z.iso.datetime(),
  appVersion: z.string(),
  data: z.object({
    exercises: recordList(exerciseSchema),
    workouts: recordList(workoutSchema),
    workoutSessions: recordList(workoutSessionSchema),
    muscleGroups: recordList(muscleGroupSchema),
  }),
});

function isNewerVersion(version: unknown): boolean {
  return (
    Number.isInteger(version) && (version as number) > BACKUP_SCHEMA_VERSION
  );
}

/**
 * Checks any parsed JSON value against the backup format, every record against
 * its full domain schema (data-export scope item 2). Never throws. Names used
 * twice and links to missing records are valid, as in the live database.
 */
export function validateBackup(value: unknown): BackupValidation {
  const envelope = (value ?? {}) as {
    format?: unknown;
    schemaVersion?: unknown;
  };
  if (envelope.format !== BACKUP_FORMAT) {
    return { status: "not-a-backup", issuePaths: ["format"] };
  }
  if (isNewerVersion(envelope.schemaVersion)) {
    return { status: "newer-version", issuePaths: ["schemaVersion"] };
  }
  let parsed: ReturnType<typeof backupFileSchema.safeParse>;
  try {
    parsed = backupFileSchema.safeParse(value);
  } catch {
    // Zod overflows the stack collecting very many nested issues. No paths
    // then: the error could carry anything.
    return { status: "damaged", issuePaths: [] };
  }
  if (parsed.success) {
    return { status: "valid", backup: parsed.data };
  }
  const paths = parsed.error.issues.map((issue) =>
    issue.path.map(String).join("."),
  );
  return { status: "damaged", issuePaths: limitPaths([...new Set(paths)]) };
}
