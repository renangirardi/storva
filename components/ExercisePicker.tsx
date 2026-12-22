"use client";

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import type { Exercise } from "@/lib/domain/exercise";
import { filterExercisesByName } from "@/lib/domain/filterExercisesByName";
import { formatExerciseSummary } from "@/lib/domain/formatExerciseSummary";
import { WORKOUT_MESSAGES } from "@/lib/domain/workout";
import {
  canAddWorkoutItem,
  pickerOptionState,
  type WorkoutFormItem,
} from "@/lib/domain/workoutFormItems";
import {
  hintTextStyle,
  primaryButtonStyle,
  unavailableButtonStyle,
  wrapTextStyle,
} from "@/styles/controls";
import { colors, radius, sizing, spacing, typography } from "@/styles/tokens";
import TextField from "./TextField";

export interface ExercisePickerProps {
  open: boolean;
  /** Every exercise in the library, A-Z, kept live. */
  exercises: readonly Exercise[];
  /** The workout's current rows, for the `Added` and limit states. */
  items: readonly WorkoutFormItem[];
  onAdd: (exerciseId: string) => void;
  onClose: () => void;
  /** Focused again whenever the picker closes (`Add exercise`). */
  returnFocusRef: RefObject<HTMLElement | null>;
}

const [headingFontSize, headingLineHeight] = typography.scale.xl;

/**
 * The `Add exercises` modal on the native `<dialog>`, like `ConfirmDialog`.
 * It stays open after each pick, so several exercises can be added in a row.
 * Mount it with a new `key` per opening: that is what clears the filter.
 */
export default function ExercisePicker({
  open,
  exercises,
  items,
  onAdd,
  onClose,
  returnFocusRef,
}: ExercisePickerProps) {
  const headingId = useId();
  const filterId = useId();
  const limitHintId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  // Read in the `close` handler: tells a close the parent asked for apart
  // from one the browser did on its own.
  const openRef = useRef(open);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    openRef.current = open;
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    // jsdom has no showModal/close; the attribute keeps the dialog testable.
    const supportsModal = typeof dialog.showModal === "function";
    if (open && !dialog.open) {
      if (supportsModal) {
        dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
      document.getElementById(filterId)?.focus();
    } else if (!open && dialog.open) {
      if (supportsModal) {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
        returnFocusRef.current?.focus();
      }
    }
  }, [open, filterId, returnFocusRef]);

  const visible = filterExercisesByName(exercises, filter);
  // Only while open: closed, the dialog would repeat the form's own hint.
  const atLimit = open && !canAddWorkoutItem(items);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      onCancel={(event) => {
        // Escape or the system back gesture: the parent's state decides.
        event.preventDefault();
        onClose();
      }}
      onClose={() => {
        returnFocusRef.current?.focus();
        if (openRef.current) {
          onClose();
        }
      }}
      style={{
        width: `calc(100vw - ${2 * spacing.md}px)`,
        maxHeight: `calc(100vh - ${2 * spacing.md}px)`,
        padding: spacing.md,
        boxSizing: "border-box",
        backgroundColor: colors.background,
        color: colors.text,
        border: `1px solid ${colors.borderStrong}`,
        borderRadius: radius.sheet,
      }}
    >
      <h2
        id={headingId}
        style={{
          margin: 0,
          marginBottom: spacing.md,
          fontSize: headingFontSize,
          lineHeight: `${headingLineHeight}px`,
        }}
      >
        Add exercises
      </h2>
      <TextField
        id={filterId}
        label="Filter exercises"
        value={filter}
        onChange={setFilter}
      />
      {atLimit && (
        <p
          id={limitHintId}
          style={{ ...hintTextStyle, marginBottom: spacing.sm }}
        >
          {WORKOUT_MESSAGES.itemsTooMany}
        </p>
      )}
      {exercises.length === 0 ? (
        <p style={{ margin: 0 }}>No exercises yet.</p>
      ) : visible.length === 0 ? (
        <p role="status" style={{ margin: 0 }}>
          {`No exercises match "${filter.trim()}".`}
        </p>
      ) : (
        <ul
          style={{
            display: "flex",
            flexDirection: "column",
            gap: spacing.sm,
            margin: 0,
            padding: 0,
            listStyle: "none",
          }}
        >
          {visible.map((exercise) => {
            const state = pickerOptionState(items, exercise.id);
            const available = state === "available";
            return (
              <li key={exercise.id}>
                <button
                  type="button"
                  // aria-disabled rather than disabled: a just-added row keeps
                  // focus, so adding several in a row works from the keyboard.
                  aria-disabled={available ? undefined : true}
                  aria-describedby={
                    atLimit && state === "at-limit" ? limitHintId : undefined
                  }
                  onClick={() => {
                    if (available) {
                      onAdd(exercise.id);
                    }
                  }}
                  style={{
                    display: "block",
                    width: "100%",
                    minHeight: sizing.touchTarget,
                    padding: spacing.sm,
                    boxSizing: "border-box",
                    // Longhands: `unavailableButtonStyle` overrides
                    // `borderColor` alone (see `secondaryButtonStyle`).
                    borderWidth: 1,
                    borderStyle: "solid",
                    borderColor: colors.borderStrong,
                    borderRadius: radius.surface,
                    backgroundColor: colors.surface,
                    color: colors.text,
                    font: "inherit",
                    textAlign: "start",
                    cursor: "pointer",
                    ...(available ? {} : unavailableButtonStyle),
                  }}
                >
                  <span
                    style={{
                      ...wrapTextStyle,
                      display: "block",
                      fontWeight: 600,
                    }}
                  >
                    {exercise.name}
                  </span>
                  <span style={{ ...hintTextStyle, display: "block" }}>
                    {formatExerciseSummary(exercise)}
                  </span>
                  {state === "added" && (
                    <span style={{ ...hintTextStyle, display: "block" }}>
                      Added
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div style={{ marginTop: spacing.md }}>
        <button type="button" onClick={onClose} style={primaryButtonStyle}>
          Done
        </button>
      </div>
    </dialog>
  );
}
