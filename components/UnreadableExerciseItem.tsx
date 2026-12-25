"use client";

import { useRef, type Ref } from "react";
import {
  useUnreadableExerciseDelete,
  type UnreadableDeleteOutcome,
} from "@/hooks/useUnreadableExerciseDelete";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import {
  UNREADABLE_EXERCISE_TEXT,
  type UnreadableExercise,
} from "@/lib/domain/classifyExerciseRecord";
import { deleteConfirmationMessage } from "@/lib/domain/exerciseDeleteBlockers";
import {
  dangerButtonStyle,
  hintTextStyle,
  wrapTextStyle,
} from "@/styles/controls";
import { colors, radius, spacing } from "@/styles/tokens";
import AlertMessages from "./AlertMessages";
import ConfirmDialog from "./ConfirmDialog";
import Icon from "./Icon";

export interface UnreadableExerciseItemProps {
  db: StorvaDatabase;
  exercise: UnreadableExercise;
  /** The delete button's accessible name. */
  deleteLabel: string;
  onGone: (outcome: UnreadableDeleteOutcome) => void;
  /** `div` where the exercise stands alone, outside a list. */
  as?: "li" | "div";
  /** Lets `Unreadable exercise` be focused from outside. */
  labelRef?: Ref<HTMLParagraphElement>;
}

// The wrapping is inherited by the name, the messages and the dialog.
const itemStyle = {
  ...wrapTextStyle,
  padding: spacing.sm,
  borderRadius: radius.surface,
  backgroundColor: colors.surface,
};

/** Focusable from code only where a `labelRef` asks for it, not by click. */
function UnreadableLabel({
  labelRef,
}: Pick<UnreadableExerciseItemProps, "labelRef">) {
  return (
    <p
      ref={labelRef}
      tabIndex={labelRef ? -1 : undefined}
      style={{ margin: 0, fontWeight: 600 }}
    >
      {UNREADABLE_EXERCISE_TEXT.label}
    </p>
  );
}

/** One exercise that can't be read: safe details and its delete, no link. */
export default function UnreadableExerciseItem({
  db,
  exercise,
  deleteLabel,
  onGone,
  as: Container = "li",
  labelRef,
}: UnreadableExerciseItemProps) {
  const { messages, confirming, busy, request, confirm, cancel } =
    useUnreadableExerciseDelete(db, exercise.key, onGone);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <Container style={itemStyle}>
      <UnreadableLabel labelRef={labelRef} />
      {exercise.name !== undefined && (
        <p style={{ margin: 0 }}>{exercise.name}</p>
      )}
      <p style={{ ...hintTextStyle, marginBottom: spacing.sm }}>
        {UNREADABLE_EXERCISE_TEXT.explanation}
      </p>
      <AlertMessages messages={messages} />
      <button
        ref={deleteButtonRef}
        type="button"
        aria-label={deleteLabel}
        onClick={() => void request()}
        aria-disabled={busy && !confirming ? true : undefined}
        style={dangerButtonStyle}
      >
        <Icon name="delete" />
        Delete exercise
      </button>
      <ConfirmDialog
        open={confirming}
        message={deleteConfirmationMessage(exercise.name)}
        confirmLabel="Delete"
        confirmIcon="delete"
        onConfirm={() => void confirm()}
        onCancel={cancel}
        busy={busy}
        returnFocusRef={deleteButtonRef}
      />
    </Container>
  );
}
