import {
  sessionFieldKey,
  type SessionFieldDraft,
  type SessionFieldInput,
} from "@/lib/domain/parseSessionField";
import type { ExerciseFieldError } from "@/lib/domain/validateExerciseForm";
import type { LoadSet, SessionSet } from "@/lib/domain/workoutSession";
import { spacing } from "@/styles/tokens";
import TextField from "./TextField";

/** Props shared by a set's fields, whichever kind the set is. */
export interface SessionSetFieldsProps {
  exerciseId: string;
  set: SessionSet;
  /** `for set <n> of <exercise>`, after each field's label. */
  context: string;
  /** The DOM id of the field with this key. */
  fieldId: (key: string) => string;
  drafts: Readonly<Record<string, SessionFieldDraft>>;
  errors: Readonly<Record<string, ExerciseFieldError>>;
  onFieldInput: (input: SessionFieldInput) => void;
  onFieldBlur: (key: string) => void;
}

function textOf(draft: SessionFieldDraft | undefined, stored: number): string {
  return draft && "text" in draft ? draft.text : String(stored);
}

/**
 * A load set's `Load (kg)` and `Reps` fields, each showing its draft text
 * when it has one, otherwise the stored value.
 */
export default function SessionLoadFields({
  exerciseId,
  set,
  context,
  fieldId,
  drafts,
  errors,
  onFieldInput,
  onFieldBlur,
}: SessionSetFieldsProps & { set: LoadSet }) {
  const setId = set.id;
  const loadKey = sessionFieldKey({ kind: "load", exerciseId, setId });
  const repsKey = sessionFieldKey({ kind: "reps", exerciseId, setId });
  return (
    <div style={{ display: "flex", gap: spacing.sm }}>
      <div style={{ flex: 1 }}>
        <TextField
          id={fieldId(loadKey)}
          label="Load (kg)"
          labelContext={context}
          inputMode="decimal"
          value={textOf(drafts[loadKey], set.loadKg)}
          error={errors[loadKey]?.message}
          onChange={(text) =>
            onFieldInput({ kind: "load", exerciseId, setId, text })
          }
          onBlur={() => onFieldBlur(loadKey)}
        />
      </div>
      <div style={{ flex: 1 }}>
        <TextField
          id={fieldId(repsKey)}
          label="Reps"
          labelContext={context}
          inputMode="numeric"
          value={textOf(drafts[repsKey], set.reps)}
          error={errors[repsKey]?.message}
          onChange={(text) =>
            onFieldInput({ kind: "reps", exerciseId, setId, text })
          }
          onBlur={() => onFieldBlur(repsKey)}
        />
      </div>
    </div>
  );
}
