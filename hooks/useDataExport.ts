"use client";

import { useEffect, useRef, useState } from "react";
import type { BackupData } from "@/lib/backup/backupFormat";
import { backupFileName } from "@/lib/backup/backupFileName";
import {
  describeBackupDamage,
  type BackupDamageSection,
} from "@/lib/backup/describeBackupDamage";
import { prepareBackupData } from "@/lib/backup/prepareBackupData";
import { serializeBackup } from "@/lib/backup/serializeBackup";
import { logUnreadableRecord } from "@/lib/db/logUnreadableRecord";
import { readBackupRecords } from "@/lib/db/readBackupRecords";
import { saveLastExportAt } from "@/lib/db/saveLastExportAt";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { downloadFile } from "@/lib/platform/downloadFile";
import { logEvent } from "@/lib/platform/logEvent";
import { useGuardedAction } from "./useGuardedAction";

export type ExportOutcome = "started" | "failed";

/** What was read when `Export` was tapped. */
interface Snapshot {
  data: BackupData;
  exportedAt: string;
  appVersion: string;
}

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : "Error";
}

/** Builds, checks and offers the file, then records when it was asked for. */
async function deliver(
  db: StorvaDatabase,
  snapshot: Snapshot,
  report: (outcome: ExportOutcome) => void,
): Promise<void> {
  const file = serializeBackup(snapshot);
  if (!file.ok) {
    logEvent("error", "Exporting a backup failed", {
      issuePaths: file.issuePaths,
    });
    report("failed");
    return;
  }
  const blob = new Blob([file.text], { type: "application/json" });
  downloadFile(blob, backupFileName(snapshot.exportedAt));
  report("started");
  try {
    await saveLastExportAt(db, snapshot.exportedAt);
  } catch (error) {
    // The file is on its way, so the export still succeeded.
    logEvent("error", "Recording the export date failed", {
      errorName: errorName(error),
    });
  }
}

/** One read of everything, with what in it the backup can't hold as it is. */
async function readSnapshot(db: StorvaDatabase, appVersion: string) {
  const exportedAt = new Date().toISOString();
  const prepared = prepareBackupData(await readBackupRecords(db));
  for (const { key, issuePaths, logType } of prepared.leftOut) {
    logUnreadableRecord(key, issuePaths, logType);
  }
  const snapshot: Snapshot = { data: prepared.data, exportedAt, appVersion };
  return { snapshot, sections: describeBackupDamage(prepared) };
}

/** True until the screen is left. */
function useMountedRef() {
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return mounted;
}

/**
 * The export flow: read, ask first when records are damaged, download. Damaged
 * records are never changed.
 */
export function useDataExport(db: StorvaDatabase | null, appVersion: string) {
  const { busy, run } = useGuardedAction();
  const [outcome, setOutcome] = useState<ExportOutcome | null>(null);
  const [damage, setDamage] = useState<BackupDamageSection[] | null>(null);
  // Set while the dialog is open; a ref so a double tap can't use it twice.
  const pending = useRef<Snapshot | null>(null);
  const mounted = useMountedRef();

  const attempt = (action: () => Promise<void>) =>
    run(async () => {
      setOutcome(null);
      try {
        await action();
      } catch (error) {
        logEvent("error", "Exporting a backup failed", {
          errorName: errorName(error),
        });
        setOutcome("failed");
      }
    });

  const start = () => {
    if (!db || pending.current) return;
    void attempt(async () => {
      const { snapshot, sections } = await readSnapshot(db, appVersion);
      // Leaving the screen before the download starts cancels it.
      if (!mounted.current) return;
      if (sections.length === 0) {
        await deliver(db, snapshot, setOutcome);
        return;
      }
      pending.current = snapshot;
      setDamage(sections);
    });
  };

  const close = () => {
    const snapshot = pending.current;
    pending.current = null;
    setDamage(null);
    return snapshot;
  };

  const confirm = () => {
    const snapshot = close();
    if (db && snapshot) {
      void attempt(() => deliver(db, snapshot, setOutcome));
    }
  };

  return { busy, outcome, damage, start, confirm, cancel: close };
}
