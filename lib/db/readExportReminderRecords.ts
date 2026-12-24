import type { ExportReminderRecords } from "@/lib/domain/shouldShowExportReminder";
import { finishedSessionSchema } from "@/lib/domain/workoutSession";
import { EXPORT_REMINDER_DISMISSED_AT_META_KEY } from "./saveExportReminderDismissedAt";
import { LAST_EXPORT_AT_META_KEY } from "./saveLastExportAt";
import type { StorvaDatabase } from "./storvaDatabase";

/**
 * `finishedAt` of the readable finished session started last. It walks the
 * `startedAt` index from the newest and stops there. Sessions it skips are not
 * logged: history reports them.
 */
async function readLatestFinishedAt(
  db: StorvaDatabase,
): Promise<string | undefined> {
  const latest = await db.workoutSessions
    .orderBy("startedAt")
    .reverse()
    .filter((record) => finishedSessionSchema.safeParse(record).success)
    .first();
  return latest?.finishedAt;
}

/** What the export reminder is decided from, in one read transaction. */
export function readExportReminderRecords(
  db: StorvaDatabase,
): Promise<ExportReminderRecords> {
  return db.transaction("r", [db.meta, db.workoutSessions], async () => {
    const lastExport = await db.meta.get(LAST_EXPORT_AT_META_KEY);
    const dismissal = await db.meta.get(EXPORT_REMINDER_DISMISSED_AT_META_KEY);
    return {
      lastExportAt: lastExport?.value,
      dismissedAt: dismissal?.value,
      latestFinishedAt: await readLatestFinishedAt(db),
    };
  });
}
