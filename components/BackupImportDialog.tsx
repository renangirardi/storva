import type { RefObject } from "react";
import type { ImportSummary } from "@/lib/backup/describeImport";
import { listStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import ConfirmDialog from "./ConfirmDialog";

const MESSAGE =
  "Replace all data on this device with this backup? This can't be undone.";

export interface BackupImportDialogProps {
  /** `null` while there is nothing to ask. */
  summary: ImportSummary | null;
  onConfirm: () => void;
  onCancel: () => void;
  returnFocusRef: RefObject<HTMLElement | null>;
}

/** Says what the backup would replace, before anything is written. */
export default function BackupImportDialog({
  summary,
  onConfirm,
  onCancel,
  returnFocusRef,
}: BackupImportDialogProps) {
  const details = summary && (
    <>
      <p style={{ margin: 0, marginBottom: spacing.sm }}>{summary.madeOn}</p>
      <ul style={listStyle}>
        {summary.counts.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {summary.warnings.map((line) => (
        <p key={line} style={{ margin: 0, marginTop: spacing.sm }}>
          {line}
        </p>
      ))}
    </>
  );
  return (
    <ConfirmDialog
      open={summary !== null}
      message={MESSAGE}
      details={details}
      confirmLabel="Replace all data"
      onConfirm={onConfirm}
      onCancel={onCancel}
      returnFocusRef={returnFocusRef}
    />
  );
}
