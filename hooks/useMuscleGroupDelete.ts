"use client";

import { useState } from "react";
import { deleteMuscleGroup } from "@/lib/db/deleteMuscleGroup";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { MUSCLE_GROUP_MESSAGES } from "@/lib/domain/muscleGroup";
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

  function ask() {
    setMessage(undefined);
    setConfirming(true);
  }

  return { confirming, setConfirming, deleted, message, busy, ask, confirm };
}
