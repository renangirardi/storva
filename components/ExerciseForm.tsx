"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import {
  EXERCISE_MESSAGES,
  type Exercise,
  type ExerciseInput,
  type MeasurementKind,
} from "@/lib/domain/exercise";
import {
  firstInvalidField,
  validateExerciseForm,
  type ExerciseFormErrors,
  type ExerciseFormField,
  type ExerciseFormValues,
} from "@/lib/domain/validateExerciseForm";
import { logEvent } from "@/lib/platform/logEvent";
import {
  alertBoxStyle,
  fieldStyle,
  labelStyle,
  primaryButtonStyle,
} from "@/styles/controls";
import { colors, sizing, spacing } from "@/styles/tokens";
import Icon from "./Icon";
import MinutesSecondsField, {
  minutesSecondsInputId,
} from "./MinutesSecondsField";
import TextField from "./TextField";

/** What a save attempt came to; `saved` hands control back to the screen. */
export type ExerciseSaveOutcome = "saved" | "duplicate-name" | "not-found";

export interface ExerciseFormProps {
  initialValues: ExerciseFormValues;
  /** Edit mode: the kind is shown as text, with no control to change it. */
  fixedKind?: MeasurementKind;
  /** Every stored exercise, for the uniqueness check before writing. */
  existingExercises: readonly Pick<Exercise, "id" | "name">[];
  /** The exercise being edited, so it is not a duplicate of itself. */
  currentId?: string;
  onSave: (input: ExerciseInput) => Promise<ExerciseSaveOutcome>;
}

const MEASUREMENT_LABELS: Record<MeasurementKind, string> = {
  load: "Load (kg and reps)",
  duration: "Duration (time)",
};

const SAVE_FAILED_MESSAGE = "Couldn't save the exercise. Try again.";

/** The create and edit form, shared by both screens. */
export default function ExerciseForm({
  initialValues,
  fixedKind,
  existingExercises,
  currentId,
  onSave,
}: ExerciseFormProps) {
  const idPrefix = useId();
  const ids = {
    name: `${idPrefix}-name`,
    load: `${idPrefix}-load`,
    reps: `${idPrefix}-reps`,
    duration: `${idPrefix}-duration`,
    rest: `${idPrefix}-rest`,
  };

  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<ExerciseFormErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  // State updates are not synchronous, so a fast double tap could pass a
  // `saving` check twice; the ref closes that gap.
  const savingRef = useRef(false);

  const kind = fixedKind ?? values.kind;

  function update(field: keyof ExerciseFormValues) {
    return (value: string) =>
      setValues((current) => ({ ...current, [field]: value }));
  }

  function focusField(
    field: ExerciseFormField,
    fieldErrors: ExerciseFormErrors,
  ) {
    let targetId: string = ids[field];
    if (field === "duration") {
      const part = fieldErrors.duration?.parts?.[0] ?? "minutes";
      targetId = minutesSecondsInputId(ids[field], part);
    }
    document.getElementById(targetId)?.focus();
  }

  function showErrors(fieldErrors: ExerciseFormErrors) {
    setErrors(fieldErrors);
    const first = firstInvalidField(fieldErrors);
    if (first) {
      focusField(first, fieldErrors);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) {
      return;
    }
    setSaveFailed(false);
    const result = validateExerciseForm(
      { ...values, kind },
      { existing: existingExercises, currentId },
    );
    if (!result.ok) {
      showErrors(result.errors);
      return;
    }
    setErrors({});
    savingRef.current = true;
    setSaving(true);
    let outcome: ExerciseSaveOutcome | undefined;
    try {
      outcome = await onSave(result.input);
      if (outcome === "duplicate-name") {
        showErrors({ name: { message: EXERCISE_MESSAGES.nameTaken } });
      }
    } catch (error) {
      logEvent("error", "Saving an exercise failed", {
        errorName: error instanceof Error ? error.name : "Error",
      });
      setSaveFailed(true);
    } finally {
      // After `saved` the screen navigates away; keeping the button disabled
      // until then stops a second write.
      if (outcome !== "saved") {
        savingRef.current = false;
        setSaving(false);
      }
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} noValidate>
      <TextField
        id={ids.name}
        label="Name"
        value={values.name}
        onChange={update("name")}
        error={errors.name?.message}
      />

      {fixedKind ? (
        <dl style={{ ...fieldStyle, marginTop: 0 }}>
          <dt style={labelStyle}>Measurement</dt>
          <dd style={{ margin: 0, color: colors.textMuted }}>
            {MEASUREMENT_LABELS[fixedKind]}
          </dd>
        </dl>
      ) : (
        <fieldset
          style={{ ...fieldStyle, border: "none", padding: 0, marginInline: 0 }}
        >
          <legend style={{ ...labelStyle, padding: 0 }}>Measurement</legend>
          {(["load", "duration"] as const).map((option) => (
            <label
              key={option}
              style={{
                display: "flex",
                alignItems: "center",
                gap: spacing.sm,
                minHeight: sizing.touchTarget,
              }}
            >
              <input
                type="radio"
                name={`${idPrefix}-kind`}
                value={option}
                checked={values.kind === option}
                onChange={() =>
                  setValues((current) => ({ ...current, kind: option }))
                }
                style={{ margin: 0, width: spacing.lg, height: spacing.lg }}
              />
              {MEASUREMENT_LABELS[option]}
            </label>
          ))}
        </fieldset>
      )}

      {kind === "load" ? (
        <>
          <TextField
            id={ids.load}
            label="Default load (kg)"
            value={values.load}
            onChange={update("load")}
            inputMode="decimal"
            error={errors.load?.message}
          />
          <TextField
            id={ids.reps}
            label="Default reps"
            value={values.reps}
            onChange={update("reps")}
            inputMode="numeric"
            error={errors.reps?.message}
          />
        </>
      ) : (
        <MinutesSecondsField
          id={ids.duration}
          legend="Default duration"
          minutes={values.durationMinutes}
          seconds={values.durationSeconds}
          onMinutesChange={update("durationMinutes")}
          onSecondsChange={update("durationSeconds")}
          error={errors.duration}
        />
      )}

      <TextField
        id={ids.rest}
        label="Rest (seconds)"
        value={values.rest}
        onChange={update("rest")}
        inputMode="numeric"
        error={errors.rest?.message}
      />

      {saveFailed && (
        <p role="alert" style={{ ...alertBoxStyle, marginBottom: spacing.md }}>
          {SAVE_FAILED_MESSAGE}
        </p>
      )}

      <button type="submit" disabled={saving} style={primaryButtonStyle}>
        <Icon name="save" />
        Save
      </button>
    </form>
  );
}
