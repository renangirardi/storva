"use client";

import { type ReactNode, useRef, useState } from "react";
import { deleteWorkout } from "@/lib/db/deleteWorkout";
import { isWorkoutInProgress } from "@/lib/db/isWorkoutInProgress";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { Workout } from "@/lib/domain/workout";
import {
  deleteWorkoutConfirmationMessage,
  WORKOUT_IN_PROGRESS_DELETE_MESSAGE,
} from "@/lib/domain/workoutDeleteBlockers";
import { logEvent } from "@/lib/platform/logEvent";
import {
  actionRowStyle,
  alertBoxStyle,
  dangerButtonStyle,
} from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import ConfirmDialog from "./ConfirmDialog";
import Icon from "./Icon";

export interface DeleteWorkoutSectionProps {
  db: StorvaDatabase;
  workout: Pick<Workout, "id" | "name">;
  /** Called once the workout has been deleted. */
  onDeleted: () => void;
  /** Called when the workout was already deleted in another window. */
  onNotFound: () => void;
  /** Rendered above this section's own alert, e.g. another action's alert. */
  alertsBefore?: ReactNode;
  /** Rendered before the Delete button in the same wrapping action row. */
  actionsBefore?: ReactNode;
}

const DELETE_FAILED_MESSAGE = "Couldn't delete the workout. Try again.";

/**
 * `Delete workout`: blocked while this workout's session is in progress,
 * otherwise confirmed in a dialog, then permanent.
 */
export default function DeleteWorkoutSection({
  db,
  workout,
  onDeleted,
  onNotFound,
  alertsBefore,
  actionsBefore,
}: DeleteWorkoutSectionProps) {
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  // State updates are not synchronous, so a fast double tap could pass a
  // `busy` check twice; the ref closes that gap.
  const busyRef = useRef(false);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);

  async function run(action: () => Promise<void>) {
    if (busyRef.current) {
      return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      await action();
    } catch (error) {
      logEvent("error", "Deleting a workout failed", {
        errorName: error instanceof Error ? error.name : "Error",
      });
      setConfirming(false);
      setMessage(DELETE_FAILED_MESSAGE);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  // This early check only decides whether to ask. deleteWorkout checks again
  // inside its transaction, in case a session started while the dialog was
  // open.
  const handleDeleteClick = () =>
    run(async () => {
      if (await isWorkoutInProgress(db, workout.id)) {
        setMessage(WORKOUT_IN_PROGRESS_DELETE_MESSAGE);
        return;
      }
      setMessage(null);
      setConfirming(true);
    });

  const handleConfirm = () =>
    run(async () => {
      const result = await deleteWorkout(db, workout.id);
      if (result.status === "in-progress") {
        setConfirming(false);
        setMessage(WORKOUT_IN_PROGRESS_DELETE_MESSAGE);
        return;
      }
      if (result.status === "not-found") {
        setConfirming(false);
        onNotFound();
        return;
      }
      onDeleted();
    });

  return (
    <section aria-label="Delete" style={{ marginTop: spacing.xl }}>
      {alertsBefore}
      {message && (
        <p role="alert" style={{ ...alertBoxStyle, marginBottom: spacing.md }}>
          {message}
        </p>
      )}
      <div style={actionRowStyle}>
        {actionsBefore}
        <button
          ref={deleteButtonRef}
          type="button"
          onClick={() => void handleDeleteClick()}
          disabled={busy && !confirming}
          style={dangerButtonStyle}
        >
          <Icon name="delete" />
          Delete workout
        </button>
      </div>
      <ConfirmDialog
        open={confirming}
        message={deleteWorkoutConfirmationMessage(workout.name)}
        confirmLabel="Delete"
        confirmIcon="delete"
        onConfirm={() => void handleConfirm()}
        onCancel={() => setConfirming(false)}
        busy={busy}
        returnFocusRef={deleteButtonRef}
      />
    </section>
  );
}
