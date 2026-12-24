"use client";

import { useRef } from "react";
import { useAppShell } from "@/hooks/useAppShell";
import { useDataImport } from "@/hooks/useDataImport";
import type { ImportLock } from "@/hooks/useExportImportLock";
import { alertBoxStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import BackupImportButton from "./BackupImportButton";
import BackupImportDialog from "./BackupImportDialog";

/** The import part of the Backup section: replaces all data with a file. */
export default function BackupImport({ lock }: { lock: ImportLock }) {
  const { db } = useAppShell();
  const importData = useDataImport(db, lock);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { message } = importData;

  return (
    <div style={{ marginTop: spacing.md }}>
      <p style={{ margin: 0, marginBottom: spacing.sm }}>
        {"Import replaces everything on this device with a backup file. It " +
          "can't be undone, so export first if you want to keep what is here."}
      </p>
      <BackupImportButton
        buttonRef={buttonRef}
        unavailable={!db || importData.busy || lock.blocked}
        isTaken={lock.isTaken}
        onChoose={importData.choose}
      />
      <p aria-live="polite" style={{ margin: 0, marginTop: spacing.xs }}>
        {message?.tone === "success" ? message.text : ""}
      </p>
      {message?.tone === "alert" && (
        <p role="alert" style={alertBoxStyle}>
          {message.text}
        </p>
      )}
      <BackupImportDialog
        summary={importData.summary}
        onConfirm={importData.confirm}
        onCancel={importData.cancel}
        returnFocusRef={buttonRef}
      />
    </div>
  );
}
