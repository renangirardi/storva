import { compareNames } from "@/lib/domain/compareNames";
import { formatSessionDateTime } from "@/lib/domain/formatSessionDate";
import type { BackupData } from "./backupFormat";
import type { LeftOutRecord, PreparedBackup } from "./prepareBackupData";

/** One heading of the damaged-data dialog with its lines. */
export interface BackupDamageSection {
  heading: string;
  lines: string[];
}

// The order the dialog lists them in (data-export scope item 5).
const STORE_TITLES: readonly [store: keyof BackupData, title: string][] = [
  ["exercises", "Exercises"],
  ["workouts", "Workouts"],
  ["workoutSessions", "Training sessions"],
  ["muscleGroups", "Muscle groups"],
];

function startTime({ startedAt }: LeftOutRecord): number {
  return startedAt === undefined ? -Infinity : Date.parse(startedAt);
}

/** Newest first, undated after them; otherwise A-Z. */
function compareLeftOut(a: LeftOutRecord, b: LeftOutRecord): number {
  const timeA = startTime(a);
  const timeB = startTime(b);
  if (timeA !== timeB) {
    return timeB - timeA;
  }
  return compareNames(a.name ?? "", b.name ?? "");
}

/** `Push day (30 Nov 2026, 18:05)`, the readable part alone, or nothing. */
function recordLabel({ name, startedAt }: LeftOutRecord): string | undefined {
  if (startedAt === undefined) {
    return name;
  }
  const date = formatSessionDateTime(new Date(startedAt));
  return name === undefined ? date : `${name} (${date})`;
}

function leftOutLine(title: string, records: readonly LeftOutRecord[]): string {
  const items = [...records]
    .sort(compareLeftOut)
    .map(recordLabel)
    .filter((label) => label !== undefined);
  const unnamed = records.length - items.length;
  if (unnamed > 0) {
    items.push(`${unnamed} with no readable name`);
  }
  return `${title} (${records.length}): ${items.join(", ")}`;
}

function strippedLine(title: string, names: readonly string[]): string {
  return `${title} (${names.length}): ${[...names].sort(compareNames).join(", ")}`;
}

/**
 * What the dialog says can't go into the backup as it is. Empty when nothing
 * is damaged. Only readable names and dates appear, never other stored values.
 */
export function describeBackupDamage({
  leftOut,
  withoutMuscleGroups,
  withoutArchivedAt,
}: PreparedBackup): BackupDamageSection[] {
  const left = STORE_TITLES.flatMap(([store, title]) => {
    const records = leftOut.filter((record) => record.store === store);
    return records.length > 0 ? [leftOutLine(title, records)] : [];
  });
  const stripped: string[] = [];
  if (withoutMuscleGroups.length > 0) {
    stripped.push(
      strippedLine("Muscle groups of these exercises", withoutMuscleGroups),
    );
  }
  if (withoutArchivedAt.length > 0) {
    const line = strippedLine(
      "Archived state of these workouts",
      withoutArchivedAt,
    );
    stripped.push(`${line}. They come back as active.`);
  }
  return [
    { heading: "Left out of the backup:", lines: left },
    { heading: "Backed up without the damaged part:", lines: stripped },
  ].filter((section) => section.lines.length > 0);
}
