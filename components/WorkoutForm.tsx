"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { Exercise } from "@/lib/domain/exercise";
import {
  exerciseLabel,
  indexExercisesById,
} from "@/lib/domain/resolveWorkoutItems";
import {
  firstInvalidWorkoutField,
  refusedSave,
  validateWorkoutForm,
  type WorkoutFocusTarget,
  type WorkoutFormErrors,
  type WorkoutFormValues,
  type WorkoutSaveOutcome,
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

export type { WorkoutSaveOutcome };

export interface WorkoutFormProps {
  initialValues: WorkoutFormValues;
  /** Every readable exercise in the library, A-Z, kept live. */
  exercises: readonly Exercise[];
  /** The exercises that exist but can't be read, kept live. */
  unreadableIds?: ReadonlySet<unknown>;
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
  unreadableIds = new Set(),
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
        exerciseLabel(
          exercisesById.get(item.exerciseId),
          unreadableIds.has(item.exerciseId),
        ),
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
      unreadableIds,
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
      const refusal = refusedSave(outcome, items);
      if (refusal) {
        showErrors(refusal.errors, refusal.target);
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
                  isUnreadable={unreadableIds.has(item.exerciseId)}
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
