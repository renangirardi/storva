"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { updateExercise } from "@/lib/db/updateExercise";
import type { UnreadableExercise } from "@/lib/domain/classifyExerciseRecord";
import type { ExerciseSaveInput } from "@/lib/domain/exercise";
import { useExercise } from "./useExercise";
import { useMuscleGroupList } from "./useMuscleGroupList";

/** `leave` goes to `path`; `leaving` stays true from then on. */
export function useLeaveScreen(path: string) {
  const router = useRouter();
  // Set once the screen has saved or deleted, so the live query seeing the
  // record gone does not flash "Exercise not found." on the way out.
  const [leaving, setLeaving] = useState(false);
  function leave() {
    setLeaving(true);
    router.push(path);
  }
  return { leaving, leave };
}

/**
 * What the edit screen reads and how it saves. A save that finds the record
 * unreadable says so through `unreadable` until the next live read.
 */
export function useExerciseEdit(db: StorvaDatabase | null, id: string | null) {
  const exercise = useExercise(db, id);
  const muscleGroups = useMuscleGroupList(db);
  const [missingOnSave, setMissingOnSave] = useState(false);
  const [refused, setRefused] = useState<{
    during: typeof exercise;
    found: UnreadableExercise;
  }>();
  // The id the form has been open for.
  const [formId, setFormId] = useState<string | null>(null);

  const stored = exercise.status === "ready" ? exercise.value : undefined;
  let unreadable: UnreadableExercise | undefined;
  if (refused?.during === exercise) {
    unreadable = refused.found;
  } else if (stored && !stored.readable) {
    unreadable = stored;
  }
  const formOpen =
    !unreadable && stored?.readable && muscleGroups.status === "ready";
  if (formOpen && formId !== id) {
    setFormId(id);
  }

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
        setMissingOnSave(true);
        return "not-found";
    }
  }

  return {
    exercise,
    muscleGroups,
    unreadable,
    replacedForm: formId !== null && formId === id,
    missingOnSave,
    save,
  };
}
