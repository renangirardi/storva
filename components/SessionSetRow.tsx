import {
  durationFieldTexts,
  sessionFieldKey,
  type SessionFieldDraft,
  type SessionFieldInput,
} from "@/lib/domain/parseSessionField";
import type { ExerciseFieldError } from "@/lib/domain/validateExerciseForm";
import type { SessionSet } from "@/lib/domain/workoutSession";
import { labelStyle } from "@/styles/controls";
import { colors, radius, sizing, spacing } from "@/styles/tokens";
import MinutesSecondsField from "./MinutesSecondsField";
import TextField from "./TextField";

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

function textOf(draft: SessionFieldDraft | undefined, stored: number): string {
  return draft && "text" in draft ? draft.text : String(stored);
}

/** `Set <n>`: its load and reps, or its duration, and a `Done` checkbox. */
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
  const context = `for set ${position} of ${exerciseName}`;
  const setId = set.id;
  const doneId = fieldId(`done-${setId}`);

  let values;
  if (set.kind === "load") {
    const loadKey = sessionFieldKey({ kind: "load", exerciseId, setId });
    const repsKey = sessionFieldKey({ kind: "reps", exerciseId, setId });
    values = (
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
  } else {
    const key = sessionFieldKey({ kind: "duration", exerciseId, setId });
    const draft = drafts[key];
    const { minutes, seconds } =
      draft && "minutes" in draft ? draft : durationFieldTexts(set.durationSec);
    values = (
      <MinutesSecondsField
        id={fieldId(key)}
        legend="Duration"
        labelContext={context}
        minutes={minutes}
        seconds={seconds}
        error={errors[key]}
        onMinutesChange={(text) =>
          onFieldInput({
            kind: "duration",
            exerciseId,
            setId,
            minutes: text,
            seconds,
          })
        }
        onSecondsChange={(text) =>
          onFieldInput({
            kind: "duration",
            exerciseId,
            setId,
            minutes,
            seconds: text,
          })
        }
        onBlur={() => onFieldBlur(key)}
      />
    );
  }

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
      {values}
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
