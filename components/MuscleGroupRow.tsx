"use client";

import { useEffect, useRef, type RefObject } from "react";
import { useMuscleGroupDelete } from "@/hooks/useMuscleGroupDelete";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { MuscleGroup } from "@/lib/domain/muscleGroup";
import { colors, radius, spacing } from "@/styles/tokens";
import MuscleGroupDeleteDialog from "./MuscleGroupDeleteDialog";
import MuscleGroupRenameForm from "./MuscleGroupRenameForm";
import MuscleGroupRowActions from "./MuscleGroupRowActions";

export interface MuscleGroupRowProps {
  db: StorvaDatabase;
  group: MuscleGroup;
  renaming: boolean;
  onStartRename: () => void;
  onStopRename: () => void;
  /** Where focus goes once this group is deleted. */
  afterDeleteFocusRef: RefObject<HTMLElement | null>;
}

/**
 * Returns the close handler for Save and Cancel: once the row is back in view
 * mode it focuses `Rename`. Opening another row's rename closes this one
 * without taking focus, so only this handler asks for it.
 */
function useRenameFocus(
  renaming: boolean,
  renameButtonRef: RefObject<HTMLButtonElement | null>,
  onStopRename: () => void,
): () => void {
  const restoreFocusRef = useRef(false);

  useEffect(() => {
    if (!renaming && restoreFocusRef.current) {
      restoreFocusRef.current = false;
      renameButtonRef.current?.focus();
    }
  }, [renaming, renameButtonRef]);

  return () => {
    restoreFocusRef.current = true;
    onStopRename();
  };
}

/** One group: its name with `Rename` and `Delete`, or the inline rename. */
export default function MuscleGroupRow({
  db,
  group,
  renaming,
  onStartRename,
  onStopRename,
  afterDeleteFocusRef,
}: MuscleGroupRowProps) {
  const remove = useMuscleGroupDelete(db, group.id);
  const renameButtonRef = useRef<HTMLButtonElement>(null);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);
  const closeRename = useRenameFocus(renaming, renameButtonRef, onStopRename);

  return (
    <li
      style={{
        padding: spacing.sm,
        borderRadius: radius.surface,
        backgroundColor: colors.surface,
      }}
    >
      {renaming ? (
        <MuscleGroupRenameForm db={db} group={group} onClose={closeRename} />
      ) : (
        <MuscleGroupRowActions
          name={group.name}
          renameRef={renameButtonRef}
          deleteRef={deleteButtonRef}
          onRename={onStartRename}
          onDelete={() => void remove.ask()}
        />
      )}
      <MuscleGroupDeleteDialog
        name={group.name}
        remove={remove}
        returnFocusRef={remove.deleted ? afterDeleteFocusRef : deleteButtonRef}
      />
    </li>
  );
}
