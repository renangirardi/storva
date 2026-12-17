import type { Ref } from "react";
import {
  actionRowStyle,
  dangerButtonStyle,
  secondaryButtonStyle,
  wrapTextStyle,
} from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import Icon from "./Icon";

export interface MuscleGroupRowActionsProps {
  name: string;
  renameRef: Ref<HTMLButtonElement>;
  deleteRef: Ref<HTMLButtonElement>;
  onRename: () => void;
  onDelete: () => void;
}

/** A group's name with `Rename` and `Delete`, named after the group. */
export default function MuscleGroupRowActions({
  name,
  renameRef,
  deleteRef,
  onRename,
  onDelete,
}: MuscleGroupRowActionsProps) {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: spacing.sm,
      }}
    >
      <span style={{ ...wrapTextStyle, flex: "1 1 8rem" }}>{name}</span>
      <div style={actionRowStyle}>
        <button
          ref={renameRef}
          type="button"
          aria-label={`Rename ${name}`}
          onClick={onRename}
          style={secondaryButtonStyle}
        >
          <Icon name="edit" />
          Rename
        </button>
        <button
          ref={deleteRef}
          type="button"
          aria-label={`Delete ${name}`}
          onClick={onDelete}
          style={dangerButtonStyle}
        >
          <Icon name="delete" />
          Delete
        </button>
      </div>
    </div>
  );
}
