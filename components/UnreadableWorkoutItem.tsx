"use client";

import { useRef } from "react";
import { useUnreadableWorkoutDelete } from "@/hooks/useUnreadableWorkoutDelete";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import {
  UNREADABLE_WORKOUT_TEXT,
  type UnreadableWorkout,
} from "@/lib/domain/classifyWorkoutRecord";
import { deleteWorkoutConfirmationMessage } from "@/lib/domain/workoutDeleteBlockers";
import {
  dangerButtonStyle,
  hintTextStyle,
  wrapTextStyle,
} from "@/styles/controls";
import { colors, radius, spacing } from "@/styles/tokens";
import AlertMessages from "./AlertMessages";
import ConfirmDialog from "./ConfirmDialog";
import Icon from "./Icon";

export interface UnreadableWorkoutItemProps {
  db: StorvaDatabase;
  workout: UnreadableWorkout;
  /** The delete button's accessible name. */
  deleteLabel: string;
  onGone: () => void;
  noSessionLeft?: boolean;
}

// The wrapping is inherited by the name, the message and the dialog.
const itemStyle = {
  ...wrapTextStyle,
  padding: spacing.sm,
  borderRadius: radius.surface,
  backgroundColor: colors.surface,
};

/** One workout that can't be read: safe details and its delete, no link. */
export default function UnreadableWorkoutItem({
  db,
  workout,
  deleteLabel,
  onGone,
  noSessionLeft,
}: UnreadableWorkoutItemProps) {
  const { message, confirming, busy, request, confirm, cancel } =
    useUnreadableWorkoutDelete(db, workout.key, onGone, noSessionLeft);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <li style={itemStyle}>
      <p style={{ margin: 0, fontWeight: 600 }}>
        {UNREADABLE_WORKOUT_TEXT.label}
      </p>
      {workout.name !== undefined && (
        <p style={{ margin: 0 }}>{workout.name}</p>
      )}
      <p style={{ ...hintTextStyle, marginBottom: spacing.sm }}>
        {UNREADABLE_WORKOUT_TEXT.explanation}
      </p>
      <AlertMessages messages={message ? [message] : []} />
      <button
        ref={deleteButtonRef}
        type="button"
        aria-label={deleteLabel}
        onClick={() => void request()}
        disabled={busy && !confirming}
        style={dangerButtonStyle}
      >
        <Icon name="delete" />
        Delete workout
      </button>
      <ConfirmDialog
        open={confirming}
        message={deleteWorkoutConfirmationMessage(workout.name)}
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
