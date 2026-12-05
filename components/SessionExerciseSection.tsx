import { type CSSProperties, useId } from "react";
import {
  canAddSet,
  canRemoveLastSet,
  type SessionEdit,
} from "@/lib/domain/applySessionEdit";
import {
  sessionFieldKey,
  type SessionFieldDraft,
  type SessionFieldInput,
} from "@/lib/domain/parseSessionField";
import type { ExerciseFieldError } from "@/lib/domain/validateExerciseForm";
import {
  SESSION_MESSAGES,
  type SessionExercise,
} from "@/lib/domain/workoutSession";
import {
  currentSessionSectionStyle,
  dimmedSessionSectionStyle,
  hintTextStyle,
  secondaryButtonStyle,
  sectionTitleStyle,
  unavailableButtonStyle,
} from "@/styles/controls";
import { colors, radius, spacing } from "@/styles/tokens";
import SessionSetRow from "./SessionSetRow";
import TextField from "./TextField";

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
}

/** A small outlined marker after the progress text: `Done` or `Current`. */
function pillStyle(borderColor: string): CSSProperties {
  return {
    paddingInline: spacing.sm,
    border: `1px solid ${borderColor}`,
    borderRadius: radius.pill,
    fontWeight: 600,
  };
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
}: SessionExerciseSectionProps) {
  const headingId = useId();
  const maxSetsHintId = useId();
  const { exerciseId, exerciseName } = entry;
  const doneCount = entry.sets.filter((set) => set.done).length;
  const restKey = sessionFieldKey({ kind: "rest", exerciseId });
  const restDraft = drafts[restKey];
  const canAdd = canAddSet(entry);
  const canRemove = canRemoveLastSet(entry);

  function setButton(
    label: string,
    available: boolean,
    edit: SessionEdit,
    describedBy?: string,
  ) {
    return (
      <button
        type="button"
        // aria-disabled rather than disabled: a tap can make this button
        // unavailable while it has focus, and focus must stay on it.
        aria-disabled={available ? undefined : true}
        aria-describedby={available ? undefined : describedBy}
        // Starts with the visible label (WCAG 2.5.3 Label in Name).
        aria-label={`${label}, ${exerciseName}`}
        onClick={() => {
          if (available) {
            onEdit(edit);
          }
        }}
        style={{
          ...secondaryButtonStyle,
          ...(available ? {} : unavailableButtonStyle),
        }}
      >
        {label}
      </button>
    );
  }

  const doneLabel = entry.done
    ? "Mark exercise not done"
    : "Mark exercise done";

  return (
    <section
      aria-labelledby={headingId}
      aria-current={current ? "step" : undefined}
      style={current ? currentSessionSectionStyle : dimmedSessionSectionStyle}
    >
      <h2 id={headingId} style={sectionTitleStyle}>
        {exerciseName}
      </h2>
      <p
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: spacing.sm,
          margin: 0,
          marginBottom: spacing.sm,
        }}
      >
        <span>
          {doneCount} of {entry.sets.length} sets done
        </span>
        {current && (
          <span
            style={{ ...pillStyle(colors.accentWorkouts), color: colors.text }}
          >
            Current
          </span>
        )}
        {entry.done && <span style={pillStyle(colors.text)}>Done</span>}
      </p>
      <TextField
        id={fieldId(restKey)}
        label="Rest (seconds)"
        labelContext={`for ${exerciseName}`}
        inputMode="numeric"
        value={
          restDraft && "text" in restDraft
            ? restDraft.text
            : String(entry.restSec)
        }
        error={errors[restKey]?.message}
        onChange={(text) => onFieldInput({ kind: "rest", exerciseId, text })}
        onBlur={() => onFieldBlur(restKey)}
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
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: spacing.sm,
          marginTop: spacing.sm,
        }}
      >
        {setButton(
          "Add set",
          canAdd,
          { type: "add-set", exerciseId },
          maxSetsHintId,
        )}
        {setButton("Remove last set", canRemove, {
          type: "remove-last-set",
          exerciseId,
        })}
        <button
          type="button"
          aria-label={`${doneLabel}, ${exerciseName}`}
          onClick={() =>
            onEdit({ type: "exercise-done", exerciseId, done: !entry.done })
          }
          style={secondaryButtonStyle}
        >
          {doneLabel}
        </button>
      </div>
      {!canAdd && (
        <p
          id={maxSetsHintId}
          style={{ ...hintTextStyle, marginTop: spacing.xs }}
        >
          {SESSION_MESSAGES.maxSetsHint}
        </p>
      )}
    </section>
  );
}
