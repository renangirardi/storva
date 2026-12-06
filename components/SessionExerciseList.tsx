import type { RefObject } from "react";
import { useScrollToNextExercise } from "@/hooks/useScrollToNextExercise";
import type { SessionEditor } from "@/lib/db/createSessionEditor";
import { findCurrentExerciseIndex } from "@/lib/domain/findCurrentExerciseIndex";
import type { SessionFieldDraft } from "@/lib/domain/parseSessionField";
import type { ExerciseFieldError } from "@/lib/domain/validateExerciseForm";
import type { SessionExercise } from "@/lib/domain/workoutSession";
import SessionExerciseSection from "./SessionExerciseSection";

export interface SessionExerciseListProps {
  exercises: readonly SessionExercise[];
  editor: SessionEditor;
  fieldId: (key: string) => string;
  drafts: Readonly<Record<string, SessionFieldDraft>>;
  errors: Readonly<Record<string, ExerciseFieldError>>;
  /** Where the screen moves on to once every exercise is done. */
  finishButtonRef: RefObject<HTMLButtonElement | null>;
}

/**
 * The session's exercise sections, in order, with the current one marked
 * (docs/features/session-current-exercise-focus.md). Finishing the current
 * one moves the screen on to the next
 * (docs/features/session-scroll-to-next-exercise.md).
 */
export default function SessionExerciseList({
  exercises,
  editor,
  fieldId,
  drafts,
  errors,
  finishButtonRef,
}: SessionExerciseListProps) {
  const currentIndex = findCurrentExerciseIndex(exercises);
  const { handleEdit, headingRef } = useScrollToNextExercise(
    exercises,
    editor.act,
    finishButtonRef,
  );
  return exercises.map((entry, index) => (
    <SessionExerciseSection
      key={entry.exerciseId}
      entry={entry}
      fieldId={fieldId}
      drafts={drafts}
      errors={errors}
      onFieldInput={editor.typeText}
      onFieldBlur={editor.leaveField}
      onEdit={handleEdit}
      current={index === currentIndex}
      headingRef={headingRef(entry.exerciseId)}
    />
  ));
}
