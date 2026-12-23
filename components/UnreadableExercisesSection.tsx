"use client";

import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import {
  UNREADABLE_EXERCISE_TEXT,
  unreadableDeleteLabel,
  type UnreadableExercise,
} from "@/lib/domain/classifyExerciseRecord";
import { recordKeyId } from "@/lib/domain/recordKeyId";
import { listStyle, sectionTitleStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import UnreadableExerciseItem from "./UnreadableExerciseItem";

export interface UnreadableExercisesSectionProps {
  db: StorvaDatabase;
  exercises: readonly UnreadableExercise[];
  /** Id of the heading, which takes focus after a delete. */
  headingId: string;
  /** Called with the `recordKeyId` of an item that is leaving the list. */
  onGone: (id: string) => void;
}

/** `Unreadable exercises` on `/exercises`; the name filter never touches it. */
export default function UnreadableExercisesSection({
  db,
  exercises,
  headingId,
  onGone,
}: UnreadableExercisesSectionProps) {
  return (
    <section aria-labelledby={headingId} style={{ marginBottom: spacing.md }}>
      <h2 id={headingId} tabIndex={-1} style={sectionTitleStyle}>
        {UNREADABLE_EXERCISE_TEXT.sectionTitle}
      </h2>
      <ul style={listStyle}>
        {exercises.map((exercise, index) => {
          const id = recordKeyId(exercise.key);
          return (
            <UnreadableExerciseItem
              key={id}
              db={db}
              exercise={exercise}
              deleteLabel={unreadableDeleteLabel(index + 1, exercises.length)}
              onGone={() => onGone(id)}
            />
          );
        })}
      </ul>
    </section>
  );
}
