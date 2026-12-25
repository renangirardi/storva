"use client";

import { useRef } from "react";
import {
  useHistoryEntryDelete,
  type HistoryEntryDeleteCallbacks,
} from "@/hooks/useHistoryEntryDelete";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { HISTORY_MESSAGES } from "@/lib/domain/formatHistoryEntry";
import { alertBoxStyle, dangerButtonStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import ConfirmDialog from "./ConfirmDialog";
import Icon from "./Icon";

export interface DeleteHistoryEntrySectionProps extends HistoryEntryDeleteCallbacks {
  db: StorvaDatabase;
  id: string;
  /** Whether the entry's sets are on screen, as they are by default. */
  readable?: boolean;
}

/** `Delete from history` and its confirmation (workout-history scope 9). */
export default function DeleteHistoryEntrySection({
  db,
  id,
  readable = true,
  ...callbacks
}: DeleteHistoryEntrySectionProps) {
  const deletion = useHistoryEntryDelete(db, id, readable, callbacks);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <section aria-label="Delete" style={{ marginTop: spacing.xl }}>
      {deletion.failed && (
        <p role="alert" style={{ ...alertBoxStyle, marginBottom: spacing.md }}>
          {HISTORY_MESSAGES.deleteFailed}
        </p>
      )}
      <button
        ref={deleteButtonRef}
        type="button"
        onClick={deletion.ask}
        aria-disabled={deletion.busy ? true : undefined}
        style={dangerButtonStyle}
      >
        <Icon name="delete" />
        Delete from history
      </button>
      <ConfirmDialog
        open={deletion.confirming}
        message={HISTORY_MESSAGES.deleteConfirmation}
        confirmLabel="Delete"
        confirmIcon="delete"
        onConfirm={() => void deletion.confirm()}
        onCancel={deletion.cancel}
        busy={deletion.busy}
        returnFocusRef={deleteButtonRef}
      />
    </section>
  );
}
