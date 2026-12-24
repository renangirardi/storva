"use client";

import { useState } from "react";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { updateExercise } from "@/lib/db/updateExercise";
import type { UnreadableExercise } from "@/lib/domain/classifyExerciseRecord";
import type { ExerciseSaveInput } from "@/lib/domain/exercise";
import { useExercise } from "./useExercise";
import { useMuscleGroupList } from "./useMuscleGroupList";
import { useShownIdMemory } from "./useShownIdMemory";

/**
 * What the edit screen reads and how it saves. A save that finds the record
 * unreadable says so through `unreadable` until the next live read.
 */
export function useExerciseEdit(db: StorvaDatabase | null, id: string | null) {
  const exercise = useExercise(db, id);
  const muscleGroups = useMuscleGroupList(db);
  const [refused, setRefused] = useState<{
    during: typeof exercise;
    found: UnreadableExercise;
  }>();

  const stored = exercise.status === "ready" ? exercise.value : undefined;
  let unreadable: UnreadableExercise | undefined;
  if (refused?.during === exercise) {
    unreadable = refused.found;
  } else if (stored && !stored.readable) {
    unreadable = stored;
  }
  const { replacedForm, missingOnSave, markMissing } = useShownIdMemory(
    id,
    !unreadable && !!stored?.readable && muscleGroups.status === "ready",
    unreadable !== undefined,
  );

  async function save(
    database: StorvaDatabase,
    exerciseId: string,
    input: ExerciseSaveInput,
  ) {
    const result = await updateExercise(database, exerciseId, input);
    switch (result.status) {
      case "updated":
        return "saved";
      case "duplicate-name":
      case "missing-muscle-group":
        return result.status;
      case "unreadable":
        setRefused({ during: exercise, found: result.exercise });
        return "not-found";
      default:
        // `kind-changed` cannot come from this form (the kind is shown as
        // text); it means the stored record changed under it, like a delete.
        markMissing(exerciseId);
        return "not-found";
    }
  }

  return {
    exercise,
    muscleGroups,
    unreadable,
    replacedForm,
    missingOnSave,
    save,
  };
}
