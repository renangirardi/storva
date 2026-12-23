"use client";

import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { UnreadableWorkout } from "@/lib/domain/classifyWorkoutRecord";
import { isWorkoutArchived, type Workout } from "@/lib/domain/workout";
import { colors, radius, spacing } from "@/styles/tokens";
import { ARCHIVED_NOTE, useArchiveWorkout } from "./useArchiveWorkout";
import DeleteWorkoutSection from "./DeleteWorkoutSection";

export interface WorkoutActionsSectionProps {
  db: StorvaDatabase;
  workout: Pick<Workout, "id" | "name" | "archivedAt">;
  /** Called once the workout has been deleted. */
  onDeleted: () => void;
  /** Called when the workout was already deleted in another window. */
  onNotFound: () => void;
  /** Called when archiving found the stored record unreadable. */
  onUnreadable: (found: UnreadableWorkout) => void;
}

/**
 * The edit screen's actions below the form (Feature Brief scope item 3): the
 * archived note, then the alerts, then one wrapping row with `Archive workout`
 * first and `Delete workout` last.
 */
export default function WorkoutActionsSection({
  db,
  workout,
  onDeleted,
  onNotFound,
  onUnreadable,
}: WorkoutActionsSectionProps) {
  const archive = useArchiveWorkout({
    db,
    workout,
    onNotFound,
    onUnreadable,
  });
  return (
    <>
      {isWorkoutArchived(workout) && (
        <p
          role="status"
          style={{
            margin: 0,
            marginTop: spacing.xl,
            padding: spacing.sm,
            borderRadius: radius.control,
            backgroundColor: colors.surface,
          }}
        >
          {ARCHIVED_NOTE}
        </p>
      )}
      <DeleteWorkoutSection
        db={db}
        workout={workout}
        onDeleted={onDeleted}
        onNotFound={onNotFound}
        alertsBefore={archive.alert}
        actionsBefore={archive.button}
      />
    </>
  );
}
