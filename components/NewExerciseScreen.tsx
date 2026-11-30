"use client";

import { useRouter } from "next/navigation";
import { useAppShell } from "@/hooks/useAppShell";
import { useExerciseList } from "@/hooks/useExerciseList";
import { createExercise } from "@/lib/db/createExercise";
import type { ExerciseInput } from "@/lib/domain/exercise";
import { createExerciseFormValues } from "@/lib/domain/validateExerciseForm";
import ExerciseForm, { type ExerciseSaveOutcome } from "./ExerciseForm";

export default function NewExerciseScreen() {
  const { db } = useAppShell();
  const router = useRouter();
  const exercises = useExerciseList(db);

  if (!db) {
    return null;
  }
  const database = db;

  async function handleSave(
    input: ExerciseInput,
  ): Promise<ExerciseSaveOutcome> {
    const result = await createExercise(database, input);
    if (result.status === "duplicate-name") {
      return "duplicate-name";
    }
    router.push("/exercises");
    return "saved";
  }

  return (
    <ExerciseForm
      initialValues={createExerciseFormValues()}
      existingExercises={exercises.status === "ready" ? exercises.value : []}
      onSave={handleSave}
    />
  );
}
