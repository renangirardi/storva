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
  // record gone does not flash its "not found" message on the way out.
  const [leaving, setLeaving] = useState(false);
  function leave() {
    setLeaving(true);
    router.push(path);
  }
  return { leaving, leave };
}

/**
 * What the screen remembers about the id it shows; both are dropped when the id
 * changes. `formOpen` marks that the form has been open for it. `markMissing`
 * records a write that found the stored record gone, or of another kind.
 */
export function useShownIdMemory(
  id: string | null,
  formOpen: boolean,
  damaged: boolean,
) {
  const [formId, setFormId] = useState<string | null>(null);
  const [missingId, setMissingId] = useState<string | null>(null);

  const nextFormId = formOpen || formId === id ? id : null;
  if (formId !== nextFormId) {
    setFormId(nextFormId);
  }
  // Not dropped by a readable live read: the one catching up with a kind change
  // may come after the save. Damage drops it, so a repair brings the form back.
  if (missingId !== null && (missingId !== id || damaged)) {
    setMissingId(null);
  }

  return {
    replacedForm: formId !== null && formId === id,
    missingOnSave: missingId !== null && missingId === id,
    markMissing: setMissingId,
  };
}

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
