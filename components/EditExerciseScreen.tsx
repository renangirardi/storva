"use client";

import { useSearchParams } from "next/navigation";
import { useAppShell } from "@/hooks/useAppShell";
import { useExerciseEdit } from "@/hooks/useExerciseEdit";
import { useExerciseList } from "@/hooks/useExerciseList";
import { useLeaveScreen } from "@/hooks/useLeaveScreen";
import type { ExerciseSaveInput } from "@/lib/domain/exercise";
import { exerciseToFormValues } from "@/lib/domain/validateExerciseForm";
import DeleteExerciseSection from "./DeleteExerciseSection";
import EditUnreadableExercise from "./EditUnreadableExercise";
import ExerciseForm, { type ExerciseSaveOutcome } from "./ExerciseForm";
import { LoadFailedMessage, LoadingMessage } from "./LoadMessages";

const LIST_PATH = "/exercises";

/**
 * Reads the exercise id from `?id=` (a static route, architecture 2.1), so it
 * must render inside a Suspense boundary.
 */
export default function EditExerciseScreen() {
  const { db } = useAppShell();
  const id = useSearchParams().get("id");
  const edit = useExerciseEdit(db, id);
  const { exercise, muscleGroups, unreadable } = edit;
  const exercises = useExerciseList(db);
  const { leaving, leave: leaveToList } = useLeaveScreen(LIST_PATH);

  if (!db || leaving) {
    return null;
  }
  const database = db;

  // Before the muscle groups: this state needs none of them.
  if (unreadable) {
    return (
      <EditUnreadableExercise
        db={database}
        exercise={unreadable}
        replacedForm={edit.replacedForm}
        onDeleted={leaveToList}
      />
    );
  }
  if (exercise.status === "loading" || muscleGroups.status === "loading") {
    return <LoadingMessage />;
  }
  if (exercise.status === "failed" || muscleGroups.status === "failed") {
    return <LoadFailedMessage what="this exercise" />;
  }

  const current = exercise.value?.readable
    ? exercise.value.exercise
    : undefined;
  // The page's top navigation already holds the `Back to exercises` link.
  if (!current || edit.missingOnSave) {
    return (
      <p role="alert" style={{ margin: 0 }}>
        Exercise not found.
      </p>
    );
  }

  const exerciseId = current.id;

  async function handleSave(
    input: ExerciseSaveInput,
  ): Promise<ExerciseSaveOutcome> {
    const outcome = await edit.save(database, exerciseId, input);
    if (outcome === "saved") {
      leaveToList();
    }
    return outcome;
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
