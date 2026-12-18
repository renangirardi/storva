"use client";

import { useState } from "react";
import { deleteMuscleGroup } from "@/lib/db/deleteMuscleGroup";
import { findMuscleGroupExerciseNames } from "@/lib/db/findMuscleGroupExerciseNames";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import {
  MUSCLE_GROUP_MESSAGES,
  muscleGroupInUseMessage,
} from "@/lib/domain/muscleGroup";
import { logEvent } from "@/lib/platform/logEvent";
import { useGuardedAction } from "./useGuardedAction";

/** The confirm-then-delete flow of one row. */
export function useMuscleGroupDelete(db: StorvaDatabase, id: string) {
  const [confirming, setConfirming] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [message, setMessage] = useState<string>();
  const { busy, run } = useGuardedAction();

  const confirm = () =>
    run(async () => {
      try {
        const result = await deleteMuscleGroup(db, id);
        if (result.status === "not-found") {
          setMessage(MUSCLE_GROUP_MESSAGES.gone);
        } else if (result.status === "in-use") {
          setMessage(muscleGroupInUseMessage(result.exerciseNames));
        } else {
          setDeleted(true);
        }
      } catch (caught) {
        logEvent("error", "Deleting a muscle group failed", {
          errorName: caught instanceof Error ? caught.name : "Error",
        });
        setMessage(MUSCLE_GROUP_MESSAGES.deleteFailed);
      }
      setConfirming(false);
    });

  // Like `Delete exercise`: check first, so a group in use never opens the
  // dialog. The delete repeats the check inside its transaction.
  const ask = () =>
    run(async () => {
      setMessage(undefined);
      try {
        const names = await findMuscleGroupExerciseNames(db, id);
        if (names.length > 0) {
          setMessage(muscleGroupInUseMessage(names));
        } else {
          setConfirming(true);
        }
      } catch (caught) {
        logEvent("error", "Checking a muscle group failed", {
          errorName: caught instanceof Error ? caught.name : "Error",
        });
        setMessage(MUSCLE_GROUP_MESSAGES.deleteFailed);
      }
    });

  return { confirming, setConfirming, deleted, message, busy, ask, confirm };
}
