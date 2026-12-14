import type {
  SessionFieldDraft,
  SessionFieldInput,
} from "@/lib/domain/parseSessionField";
import type { ExerciseFieldError } from "@/lib/domain/validateExerciseForm";
import type { SessionSet } from "@/lib/domain/workoutSession";
import { colors, spacing } from "@/styles/tokens";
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

/** `Set <n>`: its value, a pencil for its fields and a `Done` icon checkbox. */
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
        doneId={doneId}
        onDoneChange={onDoneChange}
      />
    </li>
  );
}
