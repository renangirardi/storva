import { formatSessionDateTime } from "@/lib/domain/formatSessionDate";
import { isSessionExpired } from "@/lib/domain/isSessionExpired";
import {
  BACKUP_STORE_TITLES,
  storeOfIssuePath,
  type BackupData,
  type BackupFile,
} from "./backupFormat";

export type ImportRefusal =
  | "too-big"
  | "unreadable"
  | "not-json"
  | "not-a-backup"
  | "newer-version"
  | "damaged";

/** What the device holds, unreadable records included. */
export interface DeviceData {
  counts: Record<keyof BackupData, number>;
  workoutInProgress: boolean;
}

const NOT_A_BACKUP = "This file isn't a storva backup, or it is incomplete.";

const REFUSALS: Record<ImportRefusal, string> = {
  "too-big": "This file is too big. The limit is 50 MB.",
  unreadable: "Couldn't read this file. Choose it again.",
  "not-json": NOT_A_BACKUP,
  "not-a-backup": NOT_A_BACKUP,
  "newer-version":
    "This backup was made by a newer version of storva. Update storva first.",
  damaged: "This backup is damaged and can't be imported.",
};

const UNCHANGED = "Your data hasn't changed.";

export const IMPORT_FAILED_MESSAGE = `Couldn't import the backup. Try again. ${UNCHANGED}`;

function damagedTypes(issuePaths: readonly string[]): string[] {
  const stores = new Set(issuePaths.map(storeOfIssuePath));
  return BACKUP_STORE_TITLES.filter(([store]) => stores.has(store)).map(
    ([, title]) => title,
  );
}

export function refusalMessage(
  reason: ImportRefusal,
  issuePaths: readonly string[],
): string {
  const types = reason === "damaged" ? damagedTypes(issuePaths) : [];
  const damaged = types.length > 0 ? `Damaged: ${types.join(", ")}.` : "";
  return [REFUSALS[reason], damaged, UNCHANGED].filter(Boolean).join(" ");
}

function hasNothingTrained(data: BackupData): boolean {
  return (
    data.exercises.length === 0 &&
    data.workouts.length === 0 &&
    data.workoutSessions.length === 0
  );
}

function warnings(data: BackupData, device: DeviceData, now: Date): string[] {
  const lines: string[] = [];
  if (hasNothingTrained(data)) {
    lines.push("This backup has no exercises, workouts or training sessions.");
  }
  if (device.workoutInProgress) {
    lines.push(
      "The workout in progress on this device will be lost, or go back to " +
        "how it was in the backup.",
    );
  }
  const expired = data.workoutSessions.some(
    (session) =>
      session.status === "in-progress" &&
      isSessionExpired(session.startedAt, now),
  );
  if (expired) {
    lines.push(
      "A workout in progress in the backup is from an earlier day. storva " +
        "will finish it, or discard it if no set is done.",
    );
  }
  return lines;
}

/** What the confirmation shows under its question. */
export interface ImportSummary {
  madeOn: string;
  counts: string[];
  warnings: string[];
}

export function describeImport(
  { exportedAt, data }: BackupFile,
  device: DeviceData,
  now: Date,
): ImportSummary {
  const madeOn = formatSessionDateTime(new Date(exportedAt));
  return {
    madeOn: `Backup made on ${madeOn}.`,
    counts: BACKUP_STORE_TITLES.map(
      ([store, title]) =>
        `${title}: ${device.counts[store]} now, ${data[store].length} in the backup`,
    ),
    warnings: warnings(data, device, now),
  };
}

/** `Backup imported. Exercises: 2. Workouts: 2. …` */
export function importedMessage(data: BackupData): string {
  const counts = BACKUP_STORE_TITLES.map(
    ([store, title]) => `${title}: ${data[store].length}.`,
  );
  return ["Backup imported.", ...counts].join(" ");
}
