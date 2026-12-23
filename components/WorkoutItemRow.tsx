import type { Exercise } from "@/lib/domain/exercise";
import { formatExerciseSummary } from "@/lib/domain/formatExerciseSummary";
import { exerciseLabel } from "@/lib/domain/resolveWorkoutItems";
import type { WorkoutFormItem } from "@/lib/domain/workoutFormItems";
import { hintTextStyle, wrapTextStyle } from "@/styles/controls";
import { colors, radius, spacing } from "@/styles/tokens";
import SetsStepper from "./SetsStepper";
import WorkoutItemActions from "./WorkoutItemActions";

/** The DOM ids of one row's controls, so the form can move focus to them. */
export interface WorkoutItemRowIds {
  sets: string;
  moveUp: string;
  moveDown: string;
  remove: string;
}

export interface WorkoutItemRowProps {
  item: WorkoutFormItem;
  /** `undefined` when the exercise is gone or can't be read. */
  exercise: Exercise | undefined;
  /** Its record exists but can't be read. */
  isUnreadable?: boolean;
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
  isUnreadable,
  position,
  count,
  ids,
  setsError,
  onSetsChange,
  onMove,
  onRemove,
}: WorkoutItemRowProps) {
  const name = exerciseLabel(exercise, isUnreadable);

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
      <WorkoutItemActions
        name={name}
        ids={ids}
        canMoveUp={position > 1}
        canMoveDown={position < count}
        onMove={onMove}
        onRemove={onRemove}
      />
    </li>
  );
}
