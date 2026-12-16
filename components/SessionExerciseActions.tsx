import {
  canAddSet,
  canRemoveLastSet,
  type SessionEdit,
} from "@/lib/domain/applySessionEdit";
import {
  SESSION_MESSAGES,
  type SessionExercise,
} from "@/lib/domain/workoutSession";
import { hintTextStyle, sessionActionStyle } from "@/styles/controls";
import { colors, spacing } from "@/styles/tokens";
import Icon from "./Icon";

export interface SessionExerciseActionsProps {
  entry: SessionExercise;
  /** The DOM id of the `Add set` hint, shown at the set limit. */
  maxSetsHintId: string;
  onEdit: (edit: SessionEdit) => void;
}

const rowStyle = {
  display: "flex",
  flexWrap: "wrap",
  gap: spacing.sm,
  marginTop: spacing.sm,
} as const;

interface SetButtonProps {
  label: string;
  icon: "add" | "remove";
  exerciseName: string;
  available: boolean;
  describedBy?: string;
  onPress: () => void;
}

function SetButton({
  label,
  icon,
  exerciseName,
  available,
  describedBy,
  onPress,
}: SetButtonProps) {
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
          onPress();
        }
      }}
      style={sessionActionStyle(available ? "outline" : "unavailable")}
    >
      <Icon name={icon} color={available ? colors.accentWorkouts : undefined} />
      {label}
    </button>
  );
}

interface DoneButtonProps {
  exerciseName: string;
  done: boolean;
  onToggle: () => void;
}

/** Outlined while the exercise is not done, a solid `success` fill once done. */
function DoneButton({ exerciseName, done, onToggle }: DoneButtonProps) {
  const label = done ? "Mark exercise not done" : "Mark exercise done";
  return (
    <button
      type="button"
      aria-label={`${label}, ${exerciseName}`}
      onClick={onToggle}
      style={sessionActionStyle(done ? "on" : "outline")}
    >
      <Icon name="done" color={done ? colors.background : colors.success} />
      {label}
    </button>
  );
}

/**
 * `Add set`, `Remove last set` and the done toggle under an exercise's sets,
 * each with a leading icon (docs/features/session-exercise-actions-icons.md).
 */
export default function SessionExerciseActions({
  entry,
  maxSetsHintId,
  onEdit,
}: SessionExerciseActionsProps) {
  const { exerciseId, exerciseName } = entry;
  const canAdd = canAddSet(entry);

  return (
    <>
      <div style={rowStyle}>
        <SetButton
          label="Add set"
          icon="add"
          exerciseName={exerciseName}
          available={canAdd}
          describedBy={maxSetsHintId}
          onPress={() => onEdit({ type: "add-set", exerciseId })}
        />
        <SetButton
          label="Remove last set"
          icon="remove"
          exerciseName={exerciseName}
          available={canRemoveLastSet(entry)}
          onPress={() => onEdit({ type: "remove-last-set", exerciseId })}
        />
        <DoneButton
          exerciseName={exerciseName}
          done={entry.done}
          onToggle={() =>
            onEdit({ type: "exercise-done", exerciseId, done: !entry.done })
          }
        />
      </div>
      {!canAdd && (
        <p
          id={maxSetsHintId}
          style={{ ...hintTextStyle, marginTop: spacing.xs }}
        >
          {SESSION_MESSAGES.maxSetsHint}
        </p>
      )}
    </>
  );
}
