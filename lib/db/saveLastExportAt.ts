import type { StorvaDatabase } from "./storvaDatabase";

export const LAST_EXPORT_AT_META_KEY = "lastExportAt";

/** Records when the latest export was asked for. Only the export writes it. */
export async function saveLastExportAt(
  db: StorvaDatabase,
  exportedAt: string,
): Promise<void> {
  await db.meta.put({ key: LAST_EXPORT_AT_META_KEY, value: exportedAt });
}
