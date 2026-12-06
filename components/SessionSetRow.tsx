import type {
  SessionFieldDraft,
  SessionFieldInput,
} from "@/lib/domain/parseSessionField";
import type { ExerciseFieldError } from "@/lib/domain/validateExerciseForm";
import type { SessionSet } from "@/lib/domain/workoutSession";
import { labelStyle } from "@/styles/controls";
import { colors, radius, sizing, spacing } from "@/styles/tokens";
import SessionSetValues from "./SessionSetValues";

export interface SessionSetRowProps {
  exerciseId: string;
  exerciseName: string;
  set: SessionSet;
  /** 1-based; the set's number on screen. */
  position: number;
  /** The DOM id of the field with this key. */
  fieldId: (key: string) => string;
  drafts: Readonly<Record<string, SessionFieldDraft>>;
  errors: Readonly<Record<string, ExerciseFieldError>>;
  onFieldInput: (input: SessionFieldInput) => void;
  onFieldBlur: (key: string) => void;
  onDoneChange: (done: boolean) => void;
}

/** `Set <n>`: its value with a pencil for its fields, and a `Done` checkbox. */
export default function SessionSetRow({
  exerciseId,
  exerciseName,
  set,
  position,
  fieldId,
  drafts,
  errors,
  onFieldInput,
  onFieldBlur,
  onDoneChange,
}: SessionSetRowProps) {
  const doneId = fieldId(`done-${set.id}`);

  return (
    <li
      style={{
        paddingBlock: spacing.sm,
        borderTop: `1px solid ${colors.borderStrong}`,
      }}
    >
      <p style={{ margin: 0, marginBottom: spacing.xs, fontWeight: 600 }}>
        Set {position}
      </p>
      <SessionSetValues
        exerciseId={exerciseId}
        exerciseName={exerciseName}
        set={set}
        position={position}
        context={`for set ${position} of ${exerciseName}`}
        fieldId={fieldId}
        drafts={drafts}
        errors={errors}
        onFieldInput={onFieldInput}
        onFieldBlur={onFieldBlur}
      />
      <label
        htmlFor={doneId}
        style={{
          ...labelStyle,
          display: "inline-flex",
          alignItems: "center",
          gap: spacing.sm,
          minHeight: sizing.touchTarget,
          marginBottom: 0,
          paddingInlineEnd: spacing.md,
          borderRadius: radius.control,
          cursor: "pointer",
        }}
      >
        <input
          id={doneId}
          type="checkbox"
          checked={set.done}
          onChange={(event) => onDoneChange(event.target.checked)}
          // Starts with the visible label (WCAG 2.5.3). An aria-label, not
          // hidden text, because the context follows a comma.
          aria-label={`Done, set ${position} of ${exerciseName}`}
          style={{
            width: sizing.touchTarget / 2,
            height: sizing.touchTarget / 2,
            margin: 0,
          }}
        />
        Done
      </label>
    </li>
  );
}
