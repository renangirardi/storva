"use client";

import { useRef, useState } from "react";
import type { BackupData } from "@/lib/backup/backupFormat";
import {
  describeImport,
  IMPORT_FAILED_MESSAGE,
  importedMessage,
  refusalMessage,
  type ImportRefusal,
  type ImportSummary,
} from "@/lib/backup/describeImport";
import { isTooBig, parseBackup } from "@/lib/backup/parseBackup";
import { readDeviceData } from "@/lib/db/readDeviceData";
import { replaceAllData } from "@/lib/db/replaceAllData";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { errorName, logEvent } from "@/lib/platform/logEvent";
import { readFileText } from "@/lib/platform/readFileText";
import { UNSHARED } from "./useExportImportLock";
import { useGuardedAction } from "./useGuardedAction";
import { useMountedRef } from "./useMountedRef";

export interface ImportMessage {
  tone: "success" | "alert";
  text: string;
}

/** A file that passed its checks, or why it didn't. */
async function checkFile(file: File) {
  const refused = (
    reason: ImportRefusal,
    issuePaths: readonly string[] = [],
  ) => {
    // Schema paths only: never stored values, content or the file name.
    logEvent("warn", "Refused a backup file", { reason, issuePaths });
    const text = refusalMessage(reason, issuePaths);
    return { backup: null, message: { tone: "alert", text } as const };
  };
  if (isTooBig(file.size)) {
    return refused("too-big");
  }
  let text: string;
  try {
    text = await readFileText(file);
  } catch {
    return refused("unreadable");
  }
  const result = parseBackup(text);
  return result.status === "valid"
    ? { backup: result.backup, message: null }
    : refused(result.status, result.issuePaths);
}

function failure(error: unknown): ImportMessage {
  logEvent("error", "Importing a backup failed", {
    errorName: errorName(error),
  });
  return { tone: "alert", text: IMPORT_FAILED_MESSAGE };
}

async function replaceWith(
  db: StorvaDatabase,
  data: BackupData,
): Promise<ImportMessage> {
  try {
    await replaceAllData(db, data);
    return { tone: "success", text: importedMessage(data) };
  } catch (error) {
    return failure(error);
  }
}

/**
 * The import flow: check the chosen file, ask, then replace everything with
 * the content the confirmation described.
 */
export function useDataImport(db: StorvaDatabase | null, lock = UNSHARED) {
  const { busy, run } = useGuardedAction();
  const [message, setMessage] = useState<ImportMessage | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  // Set while the dialog is open; a ref so a double tap can't use it twice.
  const pending = useRef<BackupData | null>(null);
  const mounted = useMountedRef();

  const choose = (file: File) => {
    if (!db || pending.current || !lock.take()) return;
    void run(async () => {
      setMessage(null);
      try {
        const checked = await checkFile(file);
        if (!checked.backup) {
          setMessage(checked.message);
          return;
        }
        const device = await readDeviceData(db);
        // Leaving the screen before the dialog opens drops the file.
        if (!mounted.current) return;
        pending.current = checked.backup.data;
        setSummary(describeImport(checked.backup, device, new Date()));
      } catch (error) {
        setMessage(failure(error));
      }
    }).finally(() => {
      // An open dialog keeps the lock until it is answered.
      if (!pending.current) lock.free();
    });
  };

  const close = () => {
    const data = pending.current;
    pending.current = null;
    setSummary(null);
    return data;
  };

  const confirm = () => {
    const data = close();
    if (!data) return;
    void run(async () => {
      if (db) setMessage(await replaceWith(db, data));
    }).finally(lock.free);
  };

  const cancel = () => {
    if (close()) lock.free();
  };

  return { busy, message, summary, choose, confirm, cancel };
}
