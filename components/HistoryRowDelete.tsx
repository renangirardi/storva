"use client";

import { useRef, useState } from "react";
import { useHistoryEntryDelete } from "@/hooks/useHistoryEntryDelete";
import { useReportUnmountWhileOpen } from "@/hooks/useReportUnmountWhileOpen";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { UnreadableSessionDetails } from "@/lib/domain/classifyInProgressRecord";
import {
  HISTORY_MESSAGES,
  historyRowDeleteConfirmation,
} from "@/lib/domain/formatHistoryEntry";
import { recordKeyId } from "@/lib/domain/recordKeyId";
import {
  alertBoxStyle,
  dangerButtonStyle,
  wrapTextStyle,
} from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import ConfirmDialog from "./ConfirmDialog";
import Icon from "./Icon";

/** How a row's confirmed delete ended: deleted now, or not in history. */
export type HistoryRowOutcome = "deleted" | "not-found";

/** What `/history` gives a row that has its own delete. */
export interface HistoryRowActions {
  db: StorvaDatabase;
  onGone: (outcome: HistoryRowOutcome) => void;
  /** The row left the page with its dialog open, by its `recordKeyId`. */
  onClosedByRemoval: (id: string) => void;
}

export interface HistoryRowDeleteProps extends HistoryRowActions {
  recordKey: IDBValidKey;
  details: UnreadableSessionDetails;
  /** The delete button's accessible name. */
  label: string;
}

/** The row's delete, reporting how its record left history. */
function useRowDelete(
  recordKey: IDBValidKey,
  { db, onGone, onClosedByRemoval }: HistoryRowActions,
) {
  // Once gone, the dialog must not pull focus back from the line above.
  const [gone, setGone] = useState(false);
  const report = (outcome: HistoryRowOutcome) => {
    setGone(true);
    onGone(outcome);
  };
  const deletion = useHistoryEntryDelete(db, recordKey, false, {
    onDeleted: () => report("deleted"),
    onNotFound: () => report("not-found"),
  });
  // A delete under way reports its own result.
  useReportUnmountWhileOpen(deletion.confirming && !deletion.busy, () =>
    onClosedByRemoval(recordKeyId(recordKey)),
  );
  return { deletion, gone };
}

/**
 * `Delete from history` in the row of an entry no address can open
 * (unreadable-session-records scope items 3-5).
 */
export default function HistoryRowDelete({
  recordKey,
  details,
  label,
  ...actions
}: HistoryRowDeleteProps) {
  const { deletion, gone } = useRowDelete(recordKey, actions);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <div style={{ ...wrapTextStyle, marginTop: spacing.xs }}>
      {deletion.failed && (
        <p role="alert" style={{ ...alertBoxStyle, marginBottom: spacing.sm }}>
          {HISTORY_MESSAGES.deleteFailed}
        </p>
      )}
      <button
        ref={deleteButtonRef}
        type="button"
        aria-label={label}
        onClick={deletion.ask}
        aria-disabled={deletion.busy && !deletion.confirming ? true : undefined}
        style={dangerButtonStyle}
      >
        <Icon name="delete" />
        Delete from history
      </button>
      <ConfirmDialog
        open={deletion.confirming}
        message={historyRowDeleteConfirmation(details)}
        confirmLabel="Delete"
        confirmIcon="delete"
        onConfirm={() => void deletion.confirm()}
        onCancel={deletion.cancel}
        busy={deletion.busy}
        returnFocusRef={gone ? undefined : deleteButtonRef}
      />
    </div>
  );
}
