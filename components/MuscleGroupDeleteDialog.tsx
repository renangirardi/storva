import type { RefObject } from "react";
import type { useMuscleGroupDelete } from "@/hooks/useMuscleGroupDelete";
import { alertBoxStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import ConfirmDialog from "./ConfirmDialog";

export interface MuscleGroupDeleteDialogProps {
  name: string;
  remove: ReturnType<typeof useMuscleGroupDelete>;
  returnFocusRef: RefObject<HTMLElement | null>;
}

/** The delete failure alert and the confirmation dialog of one row. */
export default function MuscleGroupDeleteDialog({
  name,
  remove,
  returnFocusRef,
}: MuscleGroupDeleteDialogProps) {
  return (
    <>
      {remove.message && (
        <p role="alert" style={{ ...alertBoxStyle, marginTop: spacing.sm }}>
          {remove.message}
        </p>
      )}
      <ConfirmDialog
        open={remove.confirming}
        message={`Delete "${name}"? This can't be undone.`}
        confirmLabel="Delete"
        confirmIcon="delete"
        onConfirm={() => void remove.confirm()}
        onCancel={() => remove.setConfirming(false)}
        busy={remove.busy}
        returnFocusRef={returnFocusRef}
      />
    </>
  );
}
