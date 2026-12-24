"use client";

import { useRef, useState } from "react";
import Icon from "@/components/Icon";
import { setWorkoutArchived } from "@/lib/db/setWorkoutArchived";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { UnreadableWorkout } from "@/lib/domain/classifyWorkoutRecord";
import { isWorkoutArchived, type Workout } from "@/lib/domain/workout";
import { logEvent } from "@/lib/platform/logEvent";
import { alertBoxStyle, archiveButtonStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";

interface ArchiveWorkoutProps {
  db: StorvaDatabase;
  workout: Pick<Workout, "id" | "archivedAt">;
  /** Called when the workout was already deleted in another window. */
  onNotFound: () => void;
  /** Called when the stored record turned out to be unreadable. */
  onUnreadable: (found: UnreadableWorkout) => void;
}

export const ARCHIVED_NOTE =
  "This workout is archived. It doesn't appear in Home's Start list.";
const ARCHIVE_FAILED_MESSAGE = "Couldn't archive the workout. Try again.";
const UNARCHIVE_FAILED_MESSAGE = "Couldn't unarchive the workout. Try again.";

/** The tap handler, with its double-tap guard and failure message. */
function useArchiveAction(
  db: StorvaDatabase,
  workout: ArchiveWorkoutProps["workout"],
  onNotFound: () => void,
  onUnreadable: ArchiveWorkoutProps["onUnreadable"],
) {
  const archived = isWorkoutArchived(workout);
  const [message, setMessage] = useState<string | null>(null);
  // State updates are not synchronous, so a fast double tap could pass a
  // `busy` check twice; the ref closes that gap.
  const busyRef = useRef(false);

  async function toggle() {
    if (busyRef.current) {
      return;
    }
    busyRef.current = true;
    setMessage(null);
    try {
      const result = await setWorkoutArchived(
        db,
        workout.id,
        !archived,
        new Date(),
      );
      if (result.status === "not-found") {
        onNotFound();
      } else if (result.status === "unreadable") {
        onUnreadable(result.workout);
      }
    } catch (error) {
      logEvent("error", "Archiving a workout failed", {
        errorName: error instanceof Error ? error.name : "Error",
      });
      setMessage(archived ? UNARCHIVE_FAILED_MESSAGE : ARCHIVE_FAILED_MESSAGE);
    } finally {
      busyRef.current = false;
    }
  }
  return { archived, message, toggle };
}

/** The failure alert, which sits above the action row. */
function ArchiveFailureAlert({ message }: { message: string | null }) {
  return message ? (
    <p role="alert" style={{ ...alertBoxStyle, marginBottom: spacing.md }}>
      {message}
    </p>
  ) : null;
}

/**
 * `Archive workout` / `Unarchive workout` (Feature Brief scope item 3): one
 * tap, no dialog, never blocked by a session. The screen stays open and the
 * same button carries the other label, so focus stays on it. It shares an
 * action row with `Delete workout`, so the screen composes it: this hook
 * holds the state; the alert and the button render where the row needs them.
 */
export function useArchiveWorkout({
  db,
  workout,
  onNotFound,
  onUnreadable,
}: ArchiveWorkoutProps) {
  const { archived, message, toggle } = useArchiveAction(
    db,
    workout,
    onNotFound,
    onUnreadable,
  );
  const button = (
    <button
      type="button"
      onClick={() => void toggle()}
      style={archiveButtonStyle}
    >
      <Icon name={archived ? "unarchive" : "archive"} />
      {archived ? "Unarchive workout" : "Archive workout"}
    </button>
  );
  return { button, alert: <ArchiveFailureAlert message={message} /> };
}
