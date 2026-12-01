"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAppShell } from "@/hooks/useAppShell";
import { useExerciseList } from "@/hooks/useExerciseList";
import { useWorkoutList } from "@/hooks/useWorkoutList";
import { createWorkout } from "@/lib/db/createWorkout";
import type { WorkoutInput } from "@/lib/domain/workout";
import { createWorkoutFormValues } from "@/lib/domain/validateWorkoutForm";
import { primaryLinkButtonStyle } from "@/styles/controls";
import { colors, spacing } from "@/styles/tokens";
import WorkoutForm, { type WorkoutSaveOutcome } from "./WorkoutForm";

const LIST_PATH = "/workouts";

export default function NewWorkoutScreen() {
  const { db } = useAppShell();
  const router = useRouter();
  const exercises = useExerciseList(db);
  const workouts = useWorkoutList(db);

  if (!db) {
    return null;
  }
  const database = db;

  if (exercises.status === "loading") {
    return (
      <p role="status" style={{ margin: 0, color: colors.textMuted }}>
        Loading...
      </p>
    );
  }
  if (exercises.status === "failed") {
    return (
      <p role="alert" style={{ margin: 0 }}>
        {"Couldn't load your exercises. Reload storva to try again."}
      </p>
    );
  }
  if (exercises.value.length === 0) {
    return (
      <>
        <p style={{ margin: 0, marginBottom: spacing.md }}>
          You need at least one exercise to build a workout.
        </p>
        <Link href="/exercises" style={primaryLinkButtonStyle}>
          Go to exercises
        </Link>
      </>
    );
  }

  async function handleSave(input: WorkoutInput): Promise<WorkoutSaveOutcome> {
    const result = await createWorkout(database, input);
    if (result.status !== "created") {
      return result;
    }
    router.push(LIST_PATH);
    return { status: "saved" };
  }

  return (
    <WorkoutForm
      initialValues={createWorkoutFormValues()}
      exercises={exercises.value}
      existingWorkouts={workouts.status === "ready" ? workouts.value : []}
      onSave={handleSave}
    />
  );
}
