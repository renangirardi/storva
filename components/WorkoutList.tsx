"use client";

import { useAppShell } from "@/hooks/useAppShell";
import { useExerciseLibrary } from "@/hooks/useExerciseList";
import { useWorkoutLibrary } from "@/hooks/useWorkoutList";
import { indexExerciseLibrary } from "@/lib/domain/resolveWorkoutItems";
import { colors } from "@/styles/tokens";
import WorkoutLibrary from "./WorkoutLibrary";
import { workoutEditHref } from "./WorkoutRows";

export { workoutEditHref };

/**
 * The workouts once they have been read. Updates live, including when an
 * exercise a workout uses is renamed.
 */
export default function WorkoutList() {
  const { db } = useAppShell();
  const workouts = useWorkoutLibrary(db);
  const exercises = useExerciseLibrary(db);

  if (workouts.status === "failed" || exercises.status === "failed") {
    return (
      <p role="alert" style={{ margin: 0 }}>
        {"Couldn't load your workouts. Reload storva to try again."}
      </p>
    );
  }
  if (!db || workouts.status === "loading" || exercises.status === "loading") {
    return (
      <p role="status" style={{ margin: 0, color: colors.textMuted }}>
        Loading...
      </p>
    );
  }
  return (
    <WorkoutLibrary
      db={db}
      library={workouts.value}
      lookup={indexExerciseLibrary(exercises.value)}
    />
  );
}
