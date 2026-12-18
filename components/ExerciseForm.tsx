"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import {
  EXERCISE_MESSAGES,
  type Exercise,
  type ExerciseSaveInput,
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
import type { MuscleGroup } from "@/lib/domain/muscleGroup";
import { alertBoxStyle, primaryButtonStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import Icon from "./Icon";
import MeasurementKindField from "./MeasurementKindField";
import MinutesSecondsField, {
  minutesSecondsInputId,
} from "./MinutesSecondsField";
import MuscleGroupPicker, {
  muscleGroupPickerFocusId,
} from "./MuscleGroupPicker";
import TextField from "./TextField";

/** What a save attempt came to; `saved` hands control back to the screen. */
export type ExerciseSaveOutcome =
  "saved" | "duplicate-name" | "not-found" | "missing-muscle-group";

export interface ExerciseFormProps {
  initialValues: ExerciseFormValues;
  /** Edit mode: the kind is shown as text, with no control to change it. */
  fixedKind?: MeasurementKind;
  /** Every stored exercise, for the uniqueness check before writing. */
  existingExercises: readonly Pick<Exercise, "id" | "name">[];
  /** The exercise being edited, so it is not a duplicate of itself. */
  currentId?: string;
  /** The live list of muscle groups, for the picker. */
  muscleGroups: readonly MuscleGroup[];
  onSave: (input: ExerciseSaveInput) => Promise<ExerciseSaveOutcome>;
}

const SAVE_FAILED_MESSAGE = "Couldn't save the exercise. Try again.";

/** The create and edit form, shared by both screens. */
export default function ExerciseForm({
  initialValues,
  fixedKind,
  existingExercises,
  currentId,
  muscleGroups,
  onSave,
}: ExerciseFormProps) {
  const idPrefix = useId();
  const ids = {
    name: `${idPrefix}-name`,
    load: `${idPrefix}-load`,
    reps: `${idPrefix}-reps`,
    duration: `${idPrefix}-duration`,
    rest: `${idPrefix}-rest`,
    muscleGroups: `${idPrefix}-groups`,
  };

  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<ExerciseFormErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  // State updates are not synchronous, so a fast double tap could pass a
  // `saving` check twice; the ref closes that gap.
  const savingRef = useRef(false);

  const kind = fixedKind ?? values.kind;
  // A group deleted meanwhile (or never there) is not shown and not saved.
  const chosenGroupIds = values.muscleGroupIds.filter((id) =>
    muscleGroups.some((group) => group.id === id),
  );

  function update(field: Exclude<keyof ExerciseFormValues, "muscleGroupIds">) {
    return (value: string) =>
      setValues((current) => ({ ...current, [field]: value }));
  }

  function toggleGroup(groupId: string) {
    setValues((current) => ({
      ...current,
      muscleGroupIds: current.muscleGroupIds.includes(groupId)
        ? current.muscleGroupIds.filter((id) => id !== groupId)
        : [...current.muscleGroupIds, groupId],
    }));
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
    if (field === "muscleGroups") {
      targetId = muscleGroupPickerFocusId(ids.muscleGroups);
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
      { ...values, kind, muscleGroupIds: chosenGroupIds },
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
      } else if (outcome === "missing-muscle-group") {
        showErrors({
          muscleGroups: { message: EXERCISE_MESSAGES.muscleGroupMissing },
        });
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

      <MeasurementKindField
        name={`${idPrefix}-kind`}
        kind={kind}
        fixed={fixedKind !== undefined}
        onChange={(option) =>
          setValues((current) => ({ ...current, kind: option }))
        }
      />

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

      <MuscleGroupPicker
        id={ids.muscleGroups}
        groups={muscleGroups}
        checkedIds={chosenGroupIds}
        onToggle={toggleGroup}
        error={errors.muscleGroups?.message}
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
