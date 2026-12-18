"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useAppShell } from "@/hooks/useAppShell";
import { useExercise } from "@/hooks/useExercise";
import { useExerciseList } from "@/hooks/useExerciseList";
import { useMuscleGroupList } from "@/hooks/useMuscleGroupList";
import { updateExercise } from "@/lib/db/updateExercise";
import type { ExerciseSaveInput } from "@/lib/domain/exercise";
import { exerciseToFormValues } from "@/lib/domain/validateExerciseForm";
import { colors } from "@/styles/tokens";
import DeleteExerciseSection from "./DeleteExerciseSection";
import ExerciseForm, { type ExerciseSaveOutcome } from "./ExerciseForm";

const LIST_PATH = "/exercises";

function LoadingMessage() {
  return (
    <p role="status" style={{ margin: 0, color: colors.textMuted }}>
      Loading...
    </p>
  );
}

function LoadFailedMessage() {
  return (
    <p role="alert" style={{ margin: 0 }}>
      {"Couldn't load this exercise. Reload storva to try again."}
    </p>
  );
}

/**
 * Reads the exercise id from `?id=` (a static route, architecture 2.1), so it
 * must render inside a Suspense boundary.
 */
export default function EditExerciseScreen() {
  const { db } = useAppShell();
  const router = useRouter();
  const id = useSearchParams().get("id");
  const exercise = useExercise(db, id);
  const exercises = useExerciseList(db);
  const muscleGroups = useMuscleGroupList(db);
  // Set once this screen has saved or deleted, so the live query seeing the
  // record gone does not flash "Exercise not found." on the way out.
  const [leaving, setLeaving] = useState(false);
  const [missingOnSave, setMissingOnSave] = useState(false);

  if (!db || leaving) {
    return null;
  }
  const database = db;

  if (exercise.status === "loading" || muscleGroups.status === "loading") {
    return <LoadingMessage />;
  }
  if (exercise.status === "failed" || muscleGroups.status === "failed") {
    return <LoadFailedMessage />;
  }

  const current = exercise.value;
  // The page's top navigation already holds the `Back to exercises` link.
  if (!current || missingOnSave) {
    return (
      <p role="alert" style={{ margin: 0 }}>
        Exercise not found.
      </p>
    );
  }

  const exerciseId = current.id;
  function leaveToList() {
    setLeaving(true);
    router.push(LIST_PATH);
  }

  async function handleSave(
    input: ExerciseSaveInput,
  ): Promise<ExerciseSaveOutcome> {
    const result = await updateExercise(database, exerciseId, input);
    if (
      result.status === "duplicate-name" ||
      result.status === "missing-muscle-group"
    ) {
      return result.status;
    }
    // `kind-changed` cannot come from this form (the kind is shown as text);
    // it would mean the stored record changed under it, like a delete.
    if (result.status !== "updated") {
      setMissingOnSave(true);
      return "not-found";
    }
    leaveToList();
    return "saved";
  }

  return (
    <>
      <ExerciseForm
        key={current.id}
        initialValues={exerciseToFormValues(current)}
        fixedKind={current.measurement.kind}
        existingExercises={exercises.status === "ready" ? exercises.value : []}
        currentId={current.id}
        muscleGroups={muscleGroups.value}
        onSave={handleSave}
      />
      <DeleteExerciseSection
        db={database}
        exercise={current}
        onDeleted={leaveToList}
      />
    </>
  );
}
