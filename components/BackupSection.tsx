"use client";

import { useRef } from "react";
import { useAppShell } from "@/hooks/useAppShell";
import { useDataExport } from "@/hooks/useDataExport";
import {
  alertBoxStyle,
  secondaryButtonStyle,
  sectionTitleStyle,
  unavailableButtonStyle,
} from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import { APP_VERSION } from "./appVersion";
import BackupDamageDialog from "./BackupDamageDialog";
import BackupImport from "./BackupImport";

const STARTED_MESSAGE =
  "Backup download started. Check that it is in your Downloads.";

/** The `/settings` section that saves all data to a file and restores it. */
export default function BackupSection() {
  const { db } = useAppShell();
  const exportData = useDataExport(db, APP_VERSION);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const unavailable = !db || exportData.busy;

  return (
    <section
      id="backup"
      aria-labelledby="backup-heading"
      style={{ marginBottom: spacing.lg }}
    >
      <h2 id="backup-heading" style={sectionTitleStyle}>
        Backup
      </h2>
      <p style={{ margin: 0, marginBottom: spacing.sm }}>
        Save all your data to a file on this device. Keep a copy somewhere else
        too.
      </p>
      <button
        ref={buttonRef}
        type="button"
        onClick={exportData.start}
        aria-disabled={unavailable}
        style={{
          ...secondaryButtonStyle,
          ...(unavailable && unavailableButtonStyle),
        }}
      >
        Export
      </button>
      <p aria-live="polite" style={{ margin: 0, marginTop: spacing.xs }}>
        {exportData.outcome === "started" ? STARTED_MESSAGE : ""}
      </p>
      {exportData.outcome === "failed" && (
        <p role="alert" style={alertBoxStyle}>
          {"Couldn't export your data. Try again."}
        </p>
      )}
      <BackupDamageDialog
        sections={exportData.damage}
        onConfirm={exportData.confirm}
        onCancel={exportData.cancel}
        returnFocusRef={buttonRef}
      />
      <BackupImport />
    </section>
  );
}
