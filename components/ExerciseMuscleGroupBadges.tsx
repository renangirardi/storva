import { exerciseMuscleGroups } from "@/lib/domain/exerciseMuscleGroups";
import type { MuscleGroup } from "@/lib/domain/muscleGroup";
import {
  badgeStyle,
  missingBadgeStyle,
  wrapTextStyle,
} from "@/styles/controls";
import { spacing } from "@/styles/tokens";

export interface ExerciseMuscleGroupBadgesProps {
  exercise: { muscleGroupIds?: unknown };
  groups: readonly MuscleGroup[];
}

/**
 * One outlined badge per muscle group, A-Z, wrapping onto more lines; one
 * dashed `No muscle groups` badge when none shows. Plain `span`s inside the
 * row link, so they are part of its accessible name.
 */
export default function ExerciseMuscleGroupBadges({
  exercise,
  groups,
}: ExerciseMuscleGroupBadgesProps) {
  const linked = exerciseMuscleGroups(exercise, groups);
  return (
    <span
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: spacing.xs,
        marginTop: spacing.xs,
      }}
    >
      {linked.length === 0 ? (
        <span style={{ ...missingBadgeStyle, ...wrapTextStyle }}>
          No muscle groups
        </span>
      ) : (
        linked.map((group) => (
          <span key={group.id} style={{ ...badgeStyle, ...wrapTextStyle }}>
            {group.name}
          </span>
        ))
      )}
    </span>
  );
}
