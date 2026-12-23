"use client";

import { useId } from "react";
import type { ExerciseLookup } from "@/lib/domain/resolveWorkoutItems";
import type { Workout } from "@/lib/domain/workout";
import { sectionTitleStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import WorkoutRows from "./WorkoutRows";

export interface ArchivedWorkoutsProps {
  workouts: readonly Workout[];
  lookup: ExerciseLookup;
}

/** The `Archived` section, last on `/workouts`. */
export default function ArchivedWorkouts({
  workouts,
  lookup,
}: ArchivedWorkoutsProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} style={{ marginTop: spacing.lg }}>
      <h2 id={headingId} style={sectionTitleStyle}>
        Archived
      </h2>
      <WorkoutRows workouts={workouts} lookup={lookup} />
    </section>
  );
}
