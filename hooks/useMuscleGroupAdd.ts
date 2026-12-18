"use client";

import { useState, type RefObject } from "react";
import { createMuscleGroup } from "@/lib/db/createMuscleGroup";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { MUSCLE_GROUP_MESSAGES } from "@/lib/domain/muscleGroup";
import { validateMuscleGroupName } from "@/lib/domain/validateMuscleGroupName";
import { logEvent } from "@/lib/platform/logEvent";
import { useGuardedAction } from "./useGuardedAction";

/** State and submit of the `New muscle group` form. */
export function useMuscleGroupAdd(
  db: StorvaDatabase,
  fieldRef: RefObject<HTMLInputElement | null>,
) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string>();
  const [failure, setFailure] = useState<string>();
  const { busy, run } = useGuardedAction();

  const submit = () =>
    run(async () => {
      setFailure(undefined);
      const check = validateMuscleGroupName(name);
      if (!check.ok) {
        setError(check.message);
        return;
      }
      try {
        const result = await createMuscleGroup(db, check.name);
        if (result.status === "duplicate-name") {
          setError(MUSCLE_GROUP_MESSAGES.nameTaken);
          return;
        }
        setError(undefined);
        setName("");
        fieldRef.current?.focus();
      } catch (caught) {
        logEvent("error", "Adding a muscle group failed", {
          errorName: caught instanceof Error ? caught.name : "Error",
        });
        setFailure(MUSCLE_GROUP_MESSAGES.saveFailed);
      }
    });

  return { name, setName, error, failure, busy, submit };
}
