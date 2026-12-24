"use client";

import { useState } from "react";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { updateWorkout } from "@/lib/db/updateWorkout";
import type { UnreadableWorkout } from "@/lib/domain/classifyWorkoutRecord";
import type { WorkoutSaveOutcome } from "@/lib/domain/validateWorkoutForm";
import type { WorkoutInput } from "@/lib/domain/workout";
import { useShownIdMemory } from "./useShownIdMemory";
import { useWorkout } from "./useWorkout";
import { useWorkoutFormData } from "./useWorkoutFormData";

/**
 * The unreadable workout to show for this live read, if any. A write that
 * refused the record counts until the next live read of it.
 */
function useUnreadableRead(read: ReturnType<typeof useWorkout>) {
  const [refused, setRefused] = useState<{
    during: typeof read;
    found: UnreadableWorkout;
  }>();

  const stored = read.status === "ready" ? read.value : undefined;
  let unreadable: UnreadableWorkout | undefined;
  if (refused?.during === read) {
    unreadable = refused.found;
  } else if (stored && !stored.readable) {
    unreadable = stored;
  }
  function markUnreadable(found: UnreadableWorkout) {
    setRefused({ during: read, found });
  }
  return { stored, unreadable, markUnreadable };
}

/**
 * What the workout edit screen reads and how it saves. A save or archive that
 * finds the record unreadable says so through `unreadable`.
 */
export function useWorkoutEdit(db: StorvaDatabase | null, id: string | null) {
  const workout = useWorkout(db, id);
  const form = useWorkoutFormData(db);
  const { stored, unreadable, markUnreadable } = useUnreadableRead(workout);
  const { replacedForm, missingOnSave, markMissing } = useShownIdMemory(
    id,
    !unreadable && !!stored?.readable && form.status === "ready",
    unreadable !== undefined,
  );

  async function save(
    database: StorvaDatabase,
    workoutId: string,
    input: WorkoutInput,
  ): Promise<WorkoutSaveOutcome> {
    const result = await updateWorkout(database, workoutId, input);
    switch (result.status) {
      case "updated":
        return { status: "saved" };
      case "unreadable":
        markUnreadable(result.workout);
        return { status: "not-found" };
      case "not-found":
        markMissing(workoutId);
        return result;
      default:
        return result;
    }
  }

  return {
    workout,
    form,
    unreadable,
    replacedForm,
    /** A save or archive found the record gone. */
    missingOnWrite: missingOnSave,
    markMissing,
    markUnreadable,
    save,
  };
}
