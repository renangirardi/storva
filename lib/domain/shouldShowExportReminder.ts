import { z } from "zod";
import type { StoragePersistenceState } from "./storagePersistenceState";

const DAY_MS = 24 * 60 * 60 * 1000;
const EXPORT_AGE_DAYS = 14;
const EXPORT_AGE_DAYS_NOT_PERSISTED = 3;
const PUT_OFF_DAYS = 3;

export interface ExportReminderRecords {
  /** `meta.lastExportAt`, as stored: not validated yet. */
  lastExportAt: unknown;
  /** `meta.exportReminderDismissedAt`, as stored: not validated yet. */
  dismissedAt: unknown;
  /** Of the latest readable finished session; `undefined` when there is none. */
  latestFinishedAt: string | undefined;
}

/**
 * The time in milliseconds, or `undefined` for "never": a missing or malformed
 * value, and one after `now` (the device clock was ahead when it was written).
 */
function pastTime(value: unknown, now: number): number | undefined {
  const parsed = z.iso.datetime().safeParse(value);
  if (!parsed.success) {
    return undefined;
  }
  const time = Date.parse(parsed.data);
  return time <= now ? time : undefined;
}

/**
 * Whether Home reminds the user to export (ADR 0007, as amended). `now` is in
 * milliseconds and must not be earlier than the read of `records`. Days are 24
 * hours, not calendar days.
 */
export function shouldShowExportReminder(
  records: ExportReminderRecords,
  storagePersistence: StoragePersistenceState | null,
  now: number,
): boolean {
  const { latestFinishedAt } = records;
  if (storagePersistence === null || latestFinishedAt === undefined) {
    return false;
  }
  const dismissed = pastTime(records.dismissedAt, now);
  if (dismissed !== undefined && now - dismissed < PUT_OFF_DAYS * DAY_MS) {
    return false;
  }
  const exported = pastTime(records.lastExportAt, now);
  if (exported === undefined) {
    return true;
  }
  const ageDays = storagePersistence.persisted
    ? EXPORT_AGE_DAYS
    : EXPORT_AGE_DAYS_NOT_PERSISTED;
  return (
    Date.parse(latestFinishedAt) > exported &&
    now - exported >= ageDays * DAY_MS
  );
}
