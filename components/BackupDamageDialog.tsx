import type { RefObject } from "react";
import type { BackupDamageSection } from "@/lib/backup/describeBackupDamage";
import { listStyle, wrapTextStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import ConfirmDialog from "./ConfirmDialog";

const MESSAGE =
  "Some of your data is damaged and can't go into the backup as it is. " +
  "Nothing will be deleted from this device.";

export interface BackupDamageDialogProps {
  /** `null` while there is nothing to ask. */
  sections: readonly BackupDamageSection[] | null;
  onConfirm: () => void;
  onCancel: () => void;
  returnFocusRef: RefObject<HTMLElement | null>;
}

/** Lists what the backup can't hold as it is, before anything downloads. */
export default function BackupDamageDialog({
  sections,
  onConfirm,
  onCancel,
  returnFocusRef,
}: BackupDamageDialogProps) {
  const details = sections?.map(({ heading, lines }) => (
    <div key={heading} style={{ ...wrapTextStyle, marginTop: spacing.sm }}>
      <p style={{ margin: 0, marginBottom: spacing.xs, fontWeight: 600 }}>
        {heading}
      </p>
      <ul style={listStyle}>
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </div>
  ));
  return (
    <ConfirmDialog
      open={sections !== null}
      message={MESSAGE}
      details={details}
      confirmLabel="Export without them"
      confirmTone="primary"
      onConfirm={onConfirm}
      onCancel={onCancel}
      returnFocusRef={returnFocusRef}
    />
  );
}
