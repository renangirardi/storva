"use client";

import { useRef } from "react";
import { useUnreadableMuscleGroupDelete } from "@/hooks/useUnreadableMuscleGroupDelete";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import {
  UNREADABLE_MUSCLE_GROUP_TEXT,
  unreadableMuscleGroupConfirmationMessage,
  type UnreadableMuscleGroup,
} from "@/lib/domain/classifyMuscleGroupRecord";
import {
  dangerButtonStyle,
  hintTextStyle,
  wrapTextStyle,
} from "@/styles/controls";
import { colors, radius, spacing } from "@/styles/tokens";
import AlertMessages from "./AlertMessages";
import ConfirmDialog from "./ConfirmDialog";
import Icon from "./Icon";

export interface UnreadableMuscleGroupItemProps {
  db: StorvaDatabase;
  group: UnreadableMuscleGroup;
  /** The delete button's accessible name. */
  deleteLabel: string;
  onGone: () => void;
}

// The wrapping is inherited by the name, the messages and the dialog.
const itemStyle = {
  ...wrapTextStyle,
  padding: spacing.sm,
  borderRadius: radius.surface,
  backgroundColor: colors.surface,
};

/** One muscle group that can't be read: safe details and its delete. */
export default function UnreadableMuscleGroupItem({
  db,
  group,
  deleteLabel,
  onGone,
}: UnreadableMuscleGroupItemProps) {
  const { messages, confirming, busy, request, confirm, cancel } =
    useUnreadableMuscleGroupDelete(db, group.key, onGone);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <li style={itemStyle}>
      <p style={{ margin: 0, fontWeight: 600 }}>
        {UNREADABLE_MUSCLE_GROUP_TEXT.label}
      </p>
      {group.name !== undefined && <p style={{ margin: 0 }}>{group.name}</p>}
      <p style={{ ...hintTextStyle, marginBottom: spacing.sm }}>
        {UNREADABLE_MUSCLE_GROUP_TEXT.explanation}
      </p>
      <AlertMessages messages={messages} />
      {/* Never `disabled` by the check: focus must stay on it when blocked. */}
      <button
        ref={deleteButtonRef}
        type="button"
        aria-label={deleteLabel}
        onClick={() => void request()}
        style={dangerButtonStyle}
      >
        <Icon name="delete" />
        Delete muscle group
      </button>
      <ConfirmDialog
        open={confirming}
        message={unreadableMuscleGroupConfirmationMessage(group.name)}
        confirmLabel="Delete"
        confirmIcon="delete"
        onConfirm={() => void confirm()}
        onCancel={cancel}
        busy={busy}
        returnFocusRef={deleteButtonRef}
      />
    </li>
  );
}
