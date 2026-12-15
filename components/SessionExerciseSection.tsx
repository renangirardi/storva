import { type Ref, useId } from "react";
import type { SessionEdit } from "@/lib/domain/applySessionEdit";
import type {
  SessionFieldDraft,
  SessionFieldInput,
} from "@/lib/domain/parseSessionField";
import type { ExerciseFieldError } from "@/lib/domain/validateExerciseForm";
import type { SessionExercise } from "@/lib/domain/workoutSession";
import {
  currentSessionSectionStyle,
  dimmedSessionSectionStyle,
  sectionTitleStyle,
} from "@/styles/controls";
import SessionExerciseActions from "./SessionExerciseActions";
import SessionExerciseProgress from "./SessionExerciseProgress";
import SessionRestValue from "./SessionRestValue";
import SessionSetRow from "./SessionSetRow";

export interface SessionExerciseSectionProps {
  entry: SessionExercise;
  fieldId: (key: string) => string;
  drafts: Readonly<Record<string, SessionFieldDraft>>;
  errors: Readonly<Record<string, ExerciseFieldError>>;
  onFieldInput: (input: SessionFieldInput) => void;
  onFieldBlur: (key: string) => void;
  onEdit: (edit: SessionEdit) => void;
  /** Whether this is the session's current exercise (`findCurrentExerciseIndex`). */
  current: boolean;
  /** Lets the screen move focus here once the previous exercise is done. */
  headingRef?: Ref<HTMLHeadingElement>;
}

/**
 * One exercise of the session (Feature Brief scope items 4-6): progress, rest,
 * a row per set, `Add set`, `Remove last set` and the done toggle.
 */
export default function SessionExerciseSection({
  entry,
  fieldId,
  drafts,
  errors,
  onFieldInput,
  onFieldBlur,
  onEdit,
  current,
  headingRef,
}: SessionExerciseSectionProps) {
  const headingId = useId();
  const maxSetsHintId = useId();
  const { exerciseId, exerciseName } = entry;

  return (
    <section
      aria-labelledby={headingId}
      aria-current={current ? "step" : undefined}
      style={current ? currentSessionSectionStyle : dimmedSessionSectionStyle}
    >
      <h2
        ref={headingRef}
        id={headingId}
        tabIndex={-1}
        style={sectionTitleStyle}
      >
        {exerciseName}
      </h2>
      <SessionExerciseProgress entry={entry} current={current} />
      <SessionRestValue
        exerciseId={exerciseId}
        exerciseName={exerciseName}
        restSec={entry.restSec}
        fieldId={fieldId}
        drafts={drafts}
        errors={errors}
        onFieldInput={onFieldInput}
        onFieldBlur={onFieldBlur}
      />
      <ol style={{ margin: 0, padding: 0, listStyle: "none" }}>
        {entry.sets.map((set, index) => (
          <SessionSetRow
            key={set.id}
            exerciseId={exerciseId}
            exerciseName={exerciseName}
            set={set}
            position={index + 1}
            fieldId={fieldId}
            drafts={drafts}
            errors={errors}
            onFieldInput={onFieldInput}
            onFieldBlur={onFieldBlur}
            onDoneChange={(done) =>
              onEdit({ type: "set-done", exerciseId, setId: set.id, done })
            }
          />
        ))}
      </ol>
      <SessionExerciseActions
        entry={entry}
        maxSetsHintId={maxSetsHintId}
        onEdit={onEdit}
      />
    </section>
  );
}
