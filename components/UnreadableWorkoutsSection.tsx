"use client";

import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import {
  UNREADABLE_WORKOUT_TEXT,
  unreadableWorkoutDeleteLabel,
  type UnreadableWorkout,
} from "@/lib/domain/classifyWorkoutRecord";
import { recordKeyId } from "@/lib/domain/recordKeyId";
import { listStyle, sectionTitleStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import UnreadableWorkoutItem from "./UnreadableWorkoutItem";

export interface UnreadableWorkoutsSectionProps {
  db: StorvaDatabase;
  workouts: readonly UnreadableWorkout[];
  /** Id of the heading, which takes focus after a delete. */
  headingId: string;
  /** Called with the `recordKeyId` of an item that is leaving the list. */
  onGone: (id: string) => void;
  /** Passed to each item: see `useUnreadableWorkoutDelete`. */
  noSessionLeft?: boolean;
}

/** `Unreadable workouts` on `/workouts` and Home. */
export default function UnreadableWorkoutsSection({
  db,
  workouts,
  headingId,
  onGone,
  noSessionLeft,
}: UnreadableWorkoutsSectionProps) {
  return (
    <section aria-labelledby={headingId} style={{ marginBottom: spacing.md }}>
      <h2 id={headingId} tabIndex={-1} style={sectionTitleStyle}>
        {UNREADABLE_WORKOUT_TEXT.sectionTitle}
      </h2>
      <ul style={listStyle}>
        {workouts.map((workout, index) => {
          const id = recordKeyId(workout.key);
          return (
            <UnreadableWorkoutItem
              key={id}
              db={db}
              workout={workout}
              deleteLabel={unreadableWorkoutDeleteLabel(
                index + 1,
                workouts.length,
              )}
              onGone={() => onGone(id)}
              noSessionLeft={noSessionLeft}
            />
          );
        })}
      </ul>
    </section>
  );
}
