import type { Exercise } from "@/lib/domain/exercise";
import { formatExerciseSummary } from "@/lib/domain/formatExerciseSummary";
import { exerciseLabel } from "@/lib/domain/resolveWorkoutItems";
import type { WorkoutFormItem } from "@/lib/domain/workoutFormItems";
import {
  hintTextStyle,
  secondaryButtonStyle,
  unavailableButtonStyle,
  visuallyHiddenStyle,
  wrapTextStyle,
} from "@/styles/controls";
import { colors, radius, spacing } from "@/styles/tokens";
import SetsStepper from "./SetsStepper";

/** The DOM ids of one row's controls, so the form can move focus to them. */
export interface WorkoutItemRowIds {
  sets: string;
  moveUp: string;
  moveDown: string;
  remove: string;
}

export interface WorkoutItemRowProps {
  item: WorkoutFormItem;
  /** `undefined` when the exercise no longer exists. */
  exercise: Exercise | undefined;
  /** 1-based. */
  position: number;
  count: number;
  ids: WorkoutItemRowIds;
  setsError?: string;
  onSetsChange: (value: string) => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}

/** One exercise of the workout form: name, defaults, `Sets`, move and remove. */
export default function WorkoutItemRow({
  item,
  exercise,
  position,
  count,
  ids,
  setsError,
  onSetsChange,
  onMove,
  onRemove,
}: WorkoutItemRowProps) {
  const name = exerciseLabel(exercise);
  const canMoveUp = position > 1;
  const canMoveDown = position < count;

  function moveButton(
    direction: -1 | 1,
    available: boolean,
    id: string,
    word: "up" | "down",
  ) {
    return (
      <button
        id={id}
        type="button"
        // aria-disabled rather than disabled: after `Move up` takes a row to
        // the top, focus stays on that button instead of being dropped.
        aria-disabled={available ? undefined : true}
        // Starts with the visible label (WCAG 2.5.3 Label in Name). An
        // aria-label, not hidden text, so no browser inserts a stray space.
        aria-label={`Move ${word}, ${name}`}
        onClick={() => {
          if (available) {
            onMove(direction);
          }
        }}
        style={{
          ...secondaryButtonStyle,
          ...(available ? {} : unavailableButtonStyle),
        }}
      >
        Move {word}
      </button>
    );
  }

  return (
    <li
      style={{
        padding: spacing.sm,
        borderRadius: radius.surface,
        backgroundColor: colors.surface,
      }}
    >
      <p style={{ ...wrapTextStyle, margin: 0, fontWeight: 600 }}>
        {position}. {name}
      </p>
      {exercise && (
        <p style={{ ...hintTextStyle, ...wrapTextStyle }}>
          {formatExerciseSummary(exercise)}
        </p>
      )}
      <div style={{ marginTop: spacing.sm }}>
        <SetsStepper
          id={ids.sets}
          exerciseName={name}
          value={item.plannedSets}
          onChange={onSetsChange}
          error={setsError}
        />
      </div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: spacing.sm,
          marginTop: spacing.sm,
        }}
      >
        {moveButton(-1, canMoveUp, ids.moveUp, "up")}
        {moveButton(1, canMoveDown, ids.moveDown, "down")}
        <button
          id={ids.remove}
          type="button"
          onClick={onRemove}
          style={secondaryButtonStyle}
        >
          Remove<span style={visuallyHiddenStyle}> {name}</span>
        </button>
      </div>
    </li>
  );
}
