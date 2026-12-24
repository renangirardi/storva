import { validateBackup } from "./validateBackup";

export const BACKUP_SIZE_LIMIT_BYTES = 50 * 1024 * 1024;

export function isTooBig(sizeBytes: number): boolean {
  return sizeBytes > BACKUP_SIZE_LIMIT_BYTES;
}

/**
 * Reads the text of a chosen file as a backup. Never throws. Text that is not
 * JSON has its own reason for the log and no schema paths.
 */
export function parseBackup(text: string) {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    // The error quotes the text, so it goes nowhere.
    return { status: "not-json" as const, issuePaths: [] as string[] };
  }
  return validateBackup(value);
}
