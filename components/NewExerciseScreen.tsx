"use client";

import { useRouter } from "next/navigation";
import { useAppShell } from "@/hooks/useAppShell";
import { useExerciseList } from "@/hooks/useExerciseList";
import { useMuscleGroupList } from "@/hooks/useMuscleGroupList";
import { createExercise } from "@/lib/db/createExercise";
import type { ExerciseSaveInput } from "@/lib/domain/exercise";
import { createExerciseFormValues } from "@/lib/domain/validateExerciseForm";
import ExerciseForm, { type ExerciseSaveOutcome } from "./ExerciseForm";
import { LoadFailedMessage } from "./LoadMessages";

export default function NewExerciseScreen() {
  const { db } = useAppShell();
  const router = useRouter();
  const exercises = useExerciseList(db);
  const muscleGroups = useMuscleGroupList(db);

  if (!db) {
    return null;
  }
  if (muscleGroups.status === "failed") {
    return <LoadFailedMessage what="the muscle groups" />;
  }
  if (muscleGroups.status !== "ready") {
    return null;
  }
  const database = db;

  async function handleSave(
    input: ExerciseSaveInput,
  ): Promise<ExerciseSaveOutcome> {
    const result = await createExercise(database, input);
    if (result.status !== "created") {
      return result.status;
    }
    router.push("/exercises");
    return "saved";
  }

  return (
    <ExerciseForm
      initialValues={createExerciseFormValues()}
      existingExercises={exercises.status === "ready" ? exercises.value : []}
      muscleGroups={muscleGroups.value}
      onSave={handleSave}
    />
  );
}
