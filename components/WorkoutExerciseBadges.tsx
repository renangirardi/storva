import type { Exercise } from "@/lib/domain/exercise";
import { exerciseLabel } from "@/lib/domain/resolveWorkoutItems";
import { badgeStyle, missingBadgeStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";

interface WorkoutExerciseBadgesProps {
  items: readonly { id: string; exerciseId: string }[];
  exercisesById: ReadonlyMap<string, Pick<Exercise, "name">>;
}

/**
 * One outlined badge per workout item, in workout order, wrapping onto more
 * lines. Plain `span`s, not a list: they sit inside the row link, whose
 * `aria-label` already names every exercise
 * (docs/features/workouts-exercise-badges.md, scope items 5 and 6).
 */
export default function WorkoutExerciseBadges({
  items,
  exercisesById,
}: WorkoutExerciseBadgesProps) {
  return (
    <span
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: spacing.xs,
        marginTop: spacing.xs,
      }}
    >
      {items.map((item) => {
        const exercise = exercisesById.get(item.exerciseId);
        return (
          <span
            key={item.id}
            style={exercise === undefined ? missingBadgeStyle : badgeStyle}
          >
            {exerciseLabel(exercise)}
          </span>
        );
      })}
    </span>
  );
}
