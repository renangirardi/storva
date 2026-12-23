"use client";

import { useSearchParams } from "next/navigation";
import { useAppShell } from "@/hooks/useAppShell";
import { useLeaveScreen } from "@/hooks/useExerciseEdit";
import { useWorkoutEdit } from "@/hooks/useWorkoutEdit";
import { useWorkoutInProgress } from "@/hooks/useWorkoutInProgress";
import { workoutToFormValues } from "@/lib/domain/validateWorkoutForm";
import type { WorkoutInput } from "@/lib/domain/workout";
import { WORKOUT_IN_PROGRESS_NOTE } from "@/lib/domain/workoutDeleteBlockers";
import { colors, radius, spacing } from "@/styles/tokens";
import EditUnreadableWorkout from "./EditUnreadableWorkout";
import { LoadFailedMessage, LoadingMessage } from "./LoadMessages";
import WorkoutActionsSection from "./WorkoutActionsSection";
import WorkoutForm, { type WorkoutSaveOutcome } from "./WorkoutForm";

const LIST_PATH = "/workouts";

/**
 * Reads the workout id from `?id=` (a static route, architecture 2.1), so it
 * must render inside a Suspense boundary.
 */
export default function EditWorkoutScreen() {
  const { db } = useAppShell();
  const id = useSearchParams().get("id");
  const edit = useWorkoutEdit(db, id);
  const { workout, form, unreadable } = edit;
  const inProgress = useWorkoutInProgress(db, id ?? "");
  const { leaving, leave: leaveToList } = useLeaveScreen(LIST_PATH);

  if (!db || leaving) {
    return null;
  }
  const database = db;

  // Before the exercises: this state needs none of them.
  if (unreadable) {
    return (
      <EditUnreadableWorkout
        db={database}
        workout={unreadable}
        replacedForm={edit.replacedForm}
        onDeleted={leaveToList}
      />
    );
  }
  if (workout.status === "failed" || form.status === "failed") {
    return <LoadFailedMessage what="this workout" />;
  }
  // Rows only render once the exercises are known, so none flashes as
  // "Missing exercise" while they load.
  if (workout.status === "loading" || form.status === "loading") {
    return <LoadingMessage />;
  }

  const current = workout.value?.readable ? workout.value.workout : undefined;
  // The page's top navigation already holds the `Back to workouts` link.
  if (!current || edit.missingOnWrite) {
    return (
      <p role="alert" style={{ margin: 0 }}>
        Workout not found.
      </p>
    );
  }

  const workoutId = current.id;

  async function handleSave(input: WorkoutInput): Promise<WorkoutSaveOutcome> {
    const outcome = await edit.save(database, workoutId, input);
    if (outcome.status === "saved") {
      leaveToList();
    }
    return outcome;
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
        {...form.value}
        currentId={current.id}
        onSave={handleSave}
      />
      <WorkoutActionsSection
        db={database}
        workout={current}
        onDeleted={leaveToList}
        onNotFound={() => edit.markMissing(workoutId)}
        onUnreadable={edit.markUnreadable}
      />
    </>
  );
}
