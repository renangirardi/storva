"use client";

import { useCallback, useEffect, useState } from "react";
import { readExportReminderRecords } from "@/lib/db/readExportReminderRecords";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import {
  shouldShowExportReminder,
  type ExportReminderRecords,
} from "@/lib/domain/shouldShowExportReminder";
import type { StoragePersistenceState } from "@/lib/domain/storagePersistenceState";
import { useLiveQuery } from "./useLiveQuery";

interface Reading {
  records: ExportReminderRecords;
  /** Taken after the read, so a time just saved is never in the future. */
  readAt: number;
}

/**
 * The time to judge `reading` at: when it was read, or when the app last
 * returned to the foreground after that. It keeps the reading, so a check with
 * the same result leaves the screen as it is.
 */
function useCheckTime(reading: Reading | undefined): number | undefined {
  const [returned, setReturned] = useState<{
    reading: Reading;
    at: number;
  } | null>(null);

  useEffect(() => {
    if (!reading) {
      return;
    }
    function handleVisibilityChange() {
      if (reading && document.visibilityState === "visible") {
        setReturned({ reading, at: Date.now() });
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [reading]);

  return returned && returned.reading === reading
    ? returned.at
    : reading?.readAt;
}

/** Whether to show the export reminder, following the database live. */
export function useExportReminder(
  db: StorvaDatabase | null,
  storagePersistence: StoragePersistenceState | null,
): boolean {
  const querier = useCallback(async (): Promise<Reading> => {
    if (!db) {
      throw new Error("No database");
    }
    const records = await readExportReminderRecords(db);
    return { records, readAt: Date.now() };
  }, [db]);
  const state = useLiveQuery(db ? querier : null);
  const reading = state.status === "ready" ? state.value : undefined;
  const now = useCheckTime(reading);

  return (
    reading !== undefined &&
    now !== undefined &&
    shouldShowExportReminder(reading.records, storagePersistence, now)
  );
}
