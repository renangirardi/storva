"use client";

import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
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
}: WorkoutActionsSectionProps) {
  const archive = useArchiveWorkout({ db, workout, onNotFound });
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
