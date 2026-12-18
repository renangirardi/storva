import Link from "next/link";
import type { Exercise } from "@/lib/domain/exercise";
import { formatExerciseSummary } from "@/lib/domain/formatExerciseSummary";
import type { MuscleGroup } from "@/lib/domain/muscleGroup";
import { hintTextStyle, iconNameLineStyle } from "@/styles/controls";
import { colors, radius, sizing, spacing } from "@/styles/tokens";
import ExerciseMuscleGroupBadges from "./ExerciseMuscleGroupBadges";
import Icon from "./Icon";

export function exerciseEditHref(id: string): string {
  return `/exercises/edit?id=${encodeURIComponent(id)}`;
}

export interface ExerciseListItemProps {
  exercise: Exercise;
  /** Absent when the groups could not be read: the badge line is left out. */
  muscleGroups: readonly MuscleGroup[] | undefined;
}

/** One row: name, defaults summary and muscle group badges, as one link. */
export default function ExerciseListItem({
  exercise,
  muscleGroups,
}: ExerciseListItemProps) {
  return (
    <li>
      <Link
        href={exerciseEditHref(exercise.id)}
        style={{
          display: "block",
          minHeight: sizing.touchTarget,
          padding: spacing.sm,
          boxSizing: "border-box",
          borderRadius: radius.surface,
          backgroundColor: colors.surface,
          color: colors.text,
          textDecoration: "none",
        }}
      >
        <span style={iconNameLineStyle}>
          <Icon name="exercises" color={colors.accentExercises} />
          {exercise.name}
        </span>
        <span style={{ ...hintTextStyle, display: "block" }}>
          {formatExerciseSummary(exercise)}
        </span>
        {muscleGroups && (
          <ExerciseMuscleGroupBadges
            exercise={exercise}
            groups={muscleGroups}
          />
        )}
      </Link>
    </li>
  );
}
