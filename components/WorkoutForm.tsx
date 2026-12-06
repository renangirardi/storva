"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { Exercise } from "@/lib/domain/exercise";
import {
  exerciseLabel,
  indexExercisesById,
} from "@/lib/domain/resolveWorkoutItems";
import {
  firstInvalidWorkoutField,
  validateWorkoutForm,
  type WorkoutFocusTarget,
  type WorkoutFormErrors,
  type WorkoutFormValues,
} from "@/lib/domain/validateWorkoutForm";
import {
  WORKOUT_MESSAGES,
  type Workout,
  type WorkoutInput,
} from "@/lib/domain/workout";
import {
  addWorkoutItem,
  canAddWorkoutItem,
  focusIndexAfterRemoval,
  moveAnnouncement,
  moveWorkoutItem,
  removeWorkoutItem,
  setPlannedSetsText,
  type WorkoutFormItem,
} from "@/lib/domain/workoutFormItems";
import { logEvent } from "@/lib/platform/logEvent";
import {
  alertBoxStyle,
  fieldStyle,
  hintTextStyle,
  primaryButtonStyle,
  secondaryButtonStyle,
  unavailableButtonStyle,
  visuallyHiddenStyle,
} from "@/styles/controls";
import { spacing, typography } from "@/styles/tokens";
import ExercisePicker from "./ExercisePicker";
import FieldError from "./FieldError";
import Icon from "./Icon";
import TextField from "./TextField";
import WorkoutItemRow, { type WorkoutItemRowIds } from "./WorkoutItemRow";

/** What a save attempt came to; `saved` hands control back to the screen. */
export type WorkoutSaveOutcome =
  | { status: "saved" }
  | { status: "duplicate-name" }
  | { status: "missing-exercises"; exerciseIds: readonly string[] }
  | { status: "not-found" };

export interface WorkoutFormProps {
  initialValues: WorkoutFormValues;
  /** Every exercise in the library, A-Z, kept live. */
  exercises: readonly Exercise[];
  /** Every stored workout, for the uniqueness check before writing. */
  existingWorkouts: readonly Pick<Workout, "id" | "name">[];
  /** The workout being edited, so it is not a duplicate of itself. */
  currentId?: string;
  onSave: (input: WorkoutInput) => Promise<WorkoutSaveOutcome>;
  /** Item ids for newly added rows; a UUID per row by default. */
  generateItemId?: () => string;
}

const SAVE_FAILED_MESSAGE = "Couldn't save the workout. Try again.";
const NO_ERRORS: WorkoutFormErrors = { sets: {} };
const [sectionFontSize, sectionLineHeight] = typography.scale.lg;

/** The create and edit form, shared by both screens. */
export default function WorkoutForm({
  initialValues,
  exercises,
  existingWorkouts,
  currentId,
  onSave,
  generateItemId = () => crypto.randomUUID(),
}: WorkoutFormProps) {
  const idPrefix = useId();
  const nameId = `${idPrefix}-name`;
  const addId = `${idPrefix}-add`;
  const exercisesHeadingId = `${idPrefix}-exercises`;
  const exercisesErrorId = `${idPrefix}-exercises-error`;
  const limitHintId = `${idPrefix}-limit`;
  const rowIds = (itemId: string): WorkoutItemRowIds => ({
    sets: `${idPrefix}-sets-${itemId}`,
    moveUp: `${idPrefix}-up-${itemId}`,
    moveDown: `${idPrefix}-down-${itemId}`,
    remove: `${idPrefix}-remove-${itemId}`,
  });

  const [name, setName] = useState(initialValues.name);
  const [items, setItems] = useState(initialValues.items);
  const [errors, setErrors] = useState<WorkoutFormErrors>(NO_ERRORS);
  const [announcement, setAnnouncement] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  // A new key per opening remounts the picker, which clears its filter.
  const [pickerKey, setPickerKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  // State updates are not synchronous, so a fast double tap could pass a
  // `saving` check twice; the ref closes that gap.
  const savingRef = useRef(false);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  // Focus after a re-render, for a control whose row has just moved.
  const pendingFocusRef = useRef<string | null>(null);

  useEffect(() => {
    if (pendingFocusRef.current) {
      document.getElementById(pendingFocusRef.current)?.focus();
      pendingFocusRef.current = null;
    }
  });

  const exercisesById = indexExercisesById(exercises);
  const exerciseIds = new Set(exercisesById.keys());
  const canAdd = canAddWorkoutItem(items);

  function focusTarget(target: WorkoutFocusTarget) {
    let id: string;
    switch (target.field) {
      case "name":
        id = nameId;
        break;
      case "add-exercise":
        id = addId;
        break;
      case "remove":
        id = rowIds(target.itemId).remove;
        break;
      case "sets":
        id = rowIds(target.itemId).sets;
        break;
    }
    document.getElementById(id)?.focus();
  }

  function showErrors(
    nextErrors: WorkoutFormErrors,
    target: WorkoutFocusTarget | undefined,
  ) {
    setErrors(nextErrors);
    if (target) {
      focusTarget(target);
    }
  }

  function handleMove(item: WorkoutFormItem, direction: -1 | 1) {
    const moved = moveWorkoutItem(items, item.id, direction);
    if (moved === items) {
      return;
    }
    setItems(moved);
    const ids = rowIds(item.id);
    pendingFocusRef.current = direction === -1 ? ids.moveUp : ids.moveDown;
    setAnnouncement(
      moveAnnouncement(
        exerciseLabel(exercisesById.get(item.exerciseId)),
        moved.indexOf(item) + 1,
        moved.length,
      ),
    );
  }

  function handleRemove(item: WorkoutFormItem) {
    const removedIndex = items.indexOf(item);
    const remaining = removeWorkoutItem(items, item.id);
    setItems(remaining);
    const focusIndex = focusIndexAfterRemoval(remaining.length, removedIndex);
    // Both targets already exist, so focus can move before the re-render.
    if (focusIndex === null) {
      addButtonRef.current?.focus();
    } else {
      document.getElementById(rowIds(remaining[focusIndex].id).remove)?.focus();
    }
  }

  function openPicker() {
    if (!canAdd) {
      return;
    }
    setPickerKey((key) => key + 1);
    setPickerOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) {
      return;
    }
    setSaveFailed(false);
    const values = { name, items };
    const result = validateWorkoutForm(values, {
      existingWorkouts,
      exerciseIds,
      currentId,
    });
    if (!result.ok) {
      showErrors(
        result.errors,
        firstInvalidWorkoutField(result.errors, values, exerciseIds),
      );
      return;
    }
    setErrors(NO_ERRORS);
    savingRef.current = true;
    setSaving(true);
    let outcome: WorkoutSaveOutcome | undefined;
    try {
      outcome = await onSave(result.input);
      if (outcome.status === "duplicate-name") {
        showErrors(
          { name: WORKOUT_MESSAGES.nameTaken, sets: {} },
          { field: "name" },
        );
      } else if (outcome.status === "missing-exercises") {
        // The repository saw the exercise gone before this window's live
        // list did, so the ids it returned decide the focus.
        const gone = new Set(outcome.exerciseIds);
        const firstMissing = items.find((item) => gone.has(item.exerciseId));
        showErrors(
          { exercises: WORKOUT_MESSAGES.missingExercises, sets: {} },
          firstMissing
            ? { field: "remove", itemId: firstMissing.id }
            : { field: "add-exercise" },
        );
      }
    } catch (error) {
      logEvent("error", "Saving a workout failed", {
        errorName: error instanceof Error ? error.name : "Error",
      });
      setSaveFailed(true);
    } finally {
      // After `saved` the screen navigates away; keeping the button disabled
      // until then stops a second write.
      if (outcome?.status !== "saved") {
        savingRef.current = false;
        setSaving(false);
      }
    }
  }

  const addDescribedBy = [
    errors.exercises ? exercisesErrorId : undefined,
    canAdd ? undefined : limitHintId,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <form onSubmit={(event) => void handleSubmit(event)} noValidate>
        <TextField
          id={nameId}
          label="Name"
          value={name}
          onChange={setName}
          error={errors.name}
        />

        <section aria-labelledby={exercisesHeadingId} style={fieldStyle}>
          <h2
            id={exercisesHeadingId}
            style={{
              margin: 0,
              marginBottom: spacing.sm,
              fontSize: sectionFontSize,
              lineHeight: `${sectionLineHeight}px`,
            }}
          >
            Exercises
          </h2>
          {items.length === 0 ? (
            <p style={{ margin: 0, marginBottom: spacing.sm }}>
              No exercises added yet.
            </p>
          ) : (
            <ol
              style={{
                display: "flex",
                flexDirection: "column",
                gap: spacing.sm,
                margin: 0,
                marginBottom: spacing.sm,
                padding: 0,
                listStyle: "none",
              }}
            >
              {items.map((item, index) => (
                <WorkoutItemRow
                  key={item.id}
                  item={item}
                  exercise={exercisesById.get(item.exerciseId)}
                  position={index + 1}
                  count={items.length}
                  ids={rowIds(item.id)}
                  setsError={errors.sets[item.id]}
                  onSetsChange={(text) =>
                    setItems((current) =>
                      setPlannedSetsText(current, item.id, text),
                    )
                  }
                  onMove={(direction) => handleMove(item, direction)}
                  onRemove={() => handleRemove(item)}
                />
              ))}
            </ol>
          )}
          <button
            ref={addButtonRef}
            id={addId}
            type="button"
            // aria-disabled rather than disabled: focus returns here when the
            // picker closes, even once the workout is full.
            aria-disabled={canAdd ? undefined : true}
            aria-describedby={addDescribedBy || undefined}
            onClick={openPicker}
            style={{
              ...secondaryButtonStyle,
              ...(canAdd ? {} : unavailableButtonStyle),
            }}
          >
            <Icon name="add" />
            Add exercise
          </button>
          {!canAdd && (
            <p
              id={limitHintId}
              style={{ ...hintTextStyle, marginTop: spacing.xs }}
            >
              {WORKOUT_MESSAGES.itemsTooMany}
            </p>
          )}
          <FieldError id={exercisesErrorId} message={errors.exercises} />
        </section>

        <p role="status" style={visuallyHiddenStyle}>
          {announcement}
        </p>

        {saveFailed && (
          <p
            role="alert"
            style={{ ...alertBoxStyle, marginBottom: spacing.md }}
          >
            {SAVE_FAILED_MESSAGE}
          </p>
        )}

        <button type="submit" disabled={saving} style={primaryButtonStyle}>
          <Icon name="save" />
          Save
        </button>
      </form>

      {/* Outside the form: Enter in the picker's filter must not submit it. */}
      <ExercisePicker
        key={pickerKey}
        open={pickerOpen}
        exercises={exercises}
        items={items}
        onAdd={(exerciseId) =>
          setItems((current) =>
            addWorkoutItem(current, exerciseId, generateItemId),
          )
        }
        onClose={() => setPickerOpen(false)}
        returnFocusRef={addButtonRef}
      />
    </>
  );
}
