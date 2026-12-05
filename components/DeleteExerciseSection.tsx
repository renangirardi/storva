"use client";

import { useRef, useState } from "react";
import { deleteExercise } from "@/lib/db/deleteExercise";
import { findExerciseDeleteBlockers } from "@/lib/db/findExerciseDeleteBlockers";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { Exercise } from "@/lib/domain/exercise";
import {
  deleteConfirmationMessage,
  describeDeleteBlockers,
  isDeleteBlocked,
} from "@/lib/domain/exerciseDeleteBlockers";
import { logEvent } from "@/lib/platform/logEvent";
import { alertBoxStyle, dangerButtonStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import ConfirmDialog from "./ConfirmDialog";
import Icon from "./Icon";

export interface DeleteExerciseSectionProps {
  db: StorvaDatabase;
  exercise: Pick<Exercise, "id" | "name">;
  /** Called once the exercise has been deleted. */
  onDeleted: () => void;
}

const DELETE_FAILED_MESSAGE = "Couldn't delete the exercise. Try again.";

/**
 * `Delete exercise`: blocked while a workout or the in-progress session uses
 * the exercise, otherwise confirmed in a dialog, then permanent.
 */
export default function DeleteExerciseSection({
  db,
  exercise,
  onDeleted,
}: DeleteExerciseSectionProps) {
  const [messages, setMessages] = useState<string[]>([]);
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
      logEvent("error", "Deleting an exercise failed", {
        errorName: error instanceof Error ? error.name : "Error",
      });
      setConfirming(false);
      setMessages([DELETE_FAILED_MESSAGE]);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  // This early check only decides whether to ask. deleteExercise checks again
  // inside its transaction, in case something changed while the dialog was
  // open.
  const handleDeleteClick = () =>
    run(async () => {
      const blockers = await findExerciseDeleteBlockers(db, exercise.id);
      if (isDeleteBlocked(blockers)) {
        setMessages(describeDeleteBlockers(blockers));
        return;
      }
      setMessages([]);
      setConfirming(true);
    });

  const handleConfirm = () =>
    run(async () => {
      const result = await deleteExercise(db, exercise.id);
      if (result.status === "blocked") {
        setConfirming(false);
        setMessages(describeDeleteBlockers(result.blockers));
        return;
      }
      // `not-found` means another window already deleted it: same end state.
      onDeleted();
    });

  return (
    <section aria-label="Delete" style={{ marginTop: spacing.xl }}>
      {messages.length > 0 && (
        <div
          role="alert"
          style={{ ...alertBoxStyle, marginBottom: spacing.md }}
        >
          {messages.map((message) => (
            <p key={message} style={{ margin: 0 }}>
              {message}
            </p>
          ))}
        </div>
      )}
      <button
        ref={deleteButtonRef}
        type="button"
        onClick={() => void handleDeleteClick()}
        disabled={busy && !confirming}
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
        onConfirm={() => void handleConfirm()}
        onCancel={() => setConfirming(false)}
        busy={busy}
        returnFocusRef={deleteButtonRef}
      />
    </section>
  );
}
