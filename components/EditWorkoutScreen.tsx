"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useAppShell } from "@/hooks/useAppShell";
import { useExerciseList } from "@/hooks/useExerciseList";
import { useWorkout } from "@/hooks/useWorkout";
import { useWorkoutInProgress } from "@/hooks/useWorkoutInProgress";
import { useWorkoutList } from "@/hooks/useWorkoutList";
import { updateWorkout } from "@/lib/db/updateWorkout";
import { workoutToFormValues } from "@/lib/domain/validateWorkoutForm";
import type { WorkoutInput } from "@/lib/domain/workout";
import { WORKOUT_IN_PROGRESS_NOTE } from "@/lib/domain/workoutDeleteBlockers";
import { colors, radius, spacing } from "@/styles/tokens";
import WorkoutActionsSection from "./WorkoutActionsSection";
import WorkoutForm, { type WorkoutSaveOutcome } from "./WorkoutForm";

const LIST_PATH = "/workouts";

/**
 * Reads the workout id from `?id=` (a static route, architecture 2.1), so it
 * must render inside a Suspense boundary.
 */
export default function EditWorkoutScreen() {
  const { db } = useAppShell();
  const router = useRouter();
  const id = useSearchParams().get("id");
  const workout = useWorkout(db, id);
  const exercises = useExerciseList(db);
  const workouts = useWorkoutList(db);
  const inProgress = useWorkoutInProgress(db, id ?? "");
  // Set once this screen has saved or deleted, so the live query seeing the
  // record gone does not flash "Workout not found." on the way out.
  const [leaving, setLeaving] = useState(false);
  const [missing, setMissing] = useState(false);

  if (!db || leaving) {
    return null;
  }
  const database = db;

  if (workout.status === "failed" || exercises.status === "failed") {
    return (
      <p role="alert" style={{ margin: 0 }}>
        {"Couldn't load this workout. Reload storva to try again."}
      </p>
    );
  }
  // Rows only render once the exercises are known, so none flashes as
  // "Missing exercise" while they load.
  if (workout.status === "loading" || exercises.status === "loading") {
    return (
      <p role="status" style={{ margin: 0, color: colors.textMuted }}>
        Loading...
      </p>
    );
  }

  const current = workout.value;
  // The page's top navigation already holds the `Back to workouts` link.
  if (!current || missing) {
    return (
      <p role="alert" style={{ margin: 0 }}>
        Workout not found.
      </p>
    );
  }

  const workoutId = current.id;
  function leaveToList() {
    setLeaving(true);
    router.push(LIST_PATH);
  }

  async function handleSave(input: WorkoutInput): Promise<WorkoutSaveOutcome> {
    const result = await updateWorkout(database, workoutId, input);
    if (result.status === "not-found") {
      setMissing(true);
      return result;
    }
    if (result.status !== "updated") {
      return result;
    }
    leaveToList();
    return { status: "saved" };
  }

  return (
    <>
      {inProgress.status === "ready" && inProgress.value && (
        <p
          role="status"
          style={{
            margin: 0,
            marginBottom: spacing.md,
            padding: spacing.sm,
            borderRadius: radius.control,
            backgroundColor: colors.surface,
          }}
        >
          {WORKOUT_IN_PROGRESS_NOTE}
        </p>
      )}
      <WorkoutForm
        key={current.id}
        initialValues={workoutToFormValues(current)}
        exercises={exercises.value}
        existingWorkouts={workouts.status === "ready" ? workouts.value : []}
        currentId={current.id}
        onSave={handleSave}
      />
      <WorkoutActionsSection
        db={database}
        workout={current}
        onDeleted={leaveToList}
        onNotFound={() => setMissing(true)}
      />
    </>
  );
}
