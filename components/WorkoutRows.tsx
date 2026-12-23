"use client";

import Link from "next/link";
import { formatExerciseCount } from "@/lib/domain/formatExerciseCount";
import { workoutRowLabel } from "@/lib/domain/formatWorkoutSummary";
import type { ExerciseLookup } from "@/lib/domain/resolveWorkoutItems";
import type { Workout } from "@/lib/domain/workout";
import {
  hintTextStyle,
  iconNameLineStyle,
  listStyle,
  wrapTextStyle,
} from "@/styles/controls";
import { colors, radius, sizing, spacing } from "@/styles/tokens";
import Icon from "./Icon";
import WorkoutExerciseBadges from "./WorkoutExerciseBadges";

export function workoutEditHref(id: string): string {
  return `/workouts/edit?id=${encodeURIComponent(id)}`;
}

export default function WorkoutRows({
  workouts,
  lookup,
  firstLinkId,
}: {
  workouts: readonly Workout[];
  lookup: ExerciseLookup;
  /** Lets the first row's link be focused from outside. */
  firstLinkId?: string;
}) {
  return (
    <ul style={listStyle}>
      {workouts.map((workout, index) => (
        <li key={workout.id}>
          <Link
            id={index === 0 ? firstLinkId : undefined}
            href={workoutEditHref(workout.id)}
            aria-label={workoutRowLabel(workout, lookup)}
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
            <WorkoutExerciseBadges items={workout.items} {...lookup} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
