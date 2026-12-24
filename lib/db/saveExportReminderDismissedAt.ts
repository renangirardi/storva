import type { StorvaDatabase } from "./storvaDatabase";

export const EXPORT_REMINDER_DISMISSED_AT_META_KEY =
  "exportReminderDismissedAt";

/** The reminder's `Later`. Device state: never exported or imported. */
export async function saveExportReminderDismissedAt(
  db: StorvaDatabase,
  dismissedAt: string,
): Promise<void> {
  await db.meta.put({
    key: EXPORT_REMINDER_DISMISSED_AT_META_KEY,
    value: dismissedAt,
  });
}
