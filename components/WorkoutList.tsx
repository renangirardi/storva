"use client";

import Link from "next/link";
import { useId } from "react";
import { useAppShell } from "@/hooks/useAppShell";
import { useExerciseList } from "@/hooks/useExerciseList";
import { useWorkoutList } from "@/hooks/useWorkoutList";
import { formatExerciseCount } from "@/lib/domain/formatExerciseCount";
import { formatWorkoutSummary } from "@/lib/domain/formatWorkoutSummary";
import { isWorkoutArchived, type Workout } from "@/lib/domain/workout";
import { indexExercisesById } from "@/lib/domain/resolveWorkoutItems";
import {
  hintTextStyle,
  iconNameLineStyle,
  sectionTitleStyle,
  wrapTextStyle,
} from "@/styles/controls";
import { colors, radius, sizing, spacing } from "@/styles/tokens";
import Icon from "./Icon";
import WorkoutExerciseBadges from "./WorkoutExerciseBadges";

export function workoutEditHref(id: string): string {
  return `/workouts/edit?id=${encodeURIComponent(id)}`;
}

function WorkoutRows({
  workouts,
  exercisesById,
}: {
  workouts: readonly Workout[];
  exercisesById: ReturnType<typeof indexExercisesById>;
}) {
  return (
    <ul
      style={{
        display: "flex",
        flexDirection: "column",
        gap: spacing.sm,
        margin: 0,
        padding: 0,
        listStyle: "none",
      }}
    >
      {workouts.map((workout) => (
        <li key={workout.id}>
          <Link
            href={workoutEditHref(workout.id)}
            aria-label={`${workout.name} ${formatWorkoutSummary(workout.items, exercisesById)}`}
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
            <span style={{ ...wrapTextStyle, ...iconNameLineStyle }}>
              <Icon name="workouts" color={colors.accentWorkouts} />
              {workout.name}
            </span>
            <span style={{ ...hintTextStyle, display: "block" }}>
              {formatExerciseCount(workout.items.length)}
            </span>
            <WorkoutExerciseBadges
              items={workout.items}
              exercisesById={exercisesById}
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * The active workouts, A-Z, then an `Archived` section.  Updates live, including when an exercise a workout uses
 * is renamed.
 */
export default function WorkoutList() {
  const archivedHeadingId = useId();
  const { db } = useAppShell();
  const workouts = useWorkoutList(db);
  const exercises = useExerciseList(db);

  if (workouts.status === "failed" || exercises.status === "failed") {
    return (
      <p role="alert" style={{ margin: 0 }}>
        {"Couldn't load your workouts. Reload storva to try again."}
      </p>
    );
  }
  if (workouts.status === "loading" || exercises.status === "loading") {
    return (
      <p role="status" style={{ margin: 0, color: colors.textMuted }}>
        Loading...
      </p>
    );
  }
  if (workouts.value.length === 0) {
    return <p style={{ margin: 0 }}>No workouts yet.</p>;
  }

  const exercisesById = indexExercisesById(exercises.value);
  const active = workouts.value.filter((w) => !isWorkoutArchived(w));
  const archived = workouts.value.filter(isWorkoutArchived);

  return (
    <>
      {active.length === 0 ? (
        <p style={{ margin: 0 }}>All your workouts are archived.</p>
      ) : (
        <WorkoutRows workouts={active} exercisesById={exercisesById} />
      )}
      {archived.length > 0 && (
        <section
          aria-labelledby={archivedHeadingId}
          style={{ marginTop: spacing.lg }}
        >
          <h2 id={archivedHeadingId} style={sectionTitleStyle}>
            Archived
          </h2>
          <WorkoutRows workouts={archived} exercisesById={exercisesById} />
        </section>
      )}
    </>
  );
}
