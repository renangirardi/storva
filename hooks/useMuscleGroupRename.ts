"use client";

import { useState } from "react";
import { renameMuscleGroup } from "@/lib/db/renameMuscleGroup";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { UNREADABLE_MUSCLE_GROUP_TEXT } from "@/lib/domain/classifyMuscleGroupRecord";
import {
  MUSCLE_GROUP_MESSAGES,
  type MuscleGroup,
} from "@/lib/domain/muscleGroup";
import { validateMuscleGroupName } from "@/lib/domain/validateMuscleGroupName";
import { logEvent } from "@/lib/platform/logEvent";
import { useGuardedAction } from "./useGuardedAction";

/** State and `Save` of one row's inline rename; `onSaved` runs on success. */
export function useMuscleGroupRename(
  db: StorvaDatabase,
  group: MuscleGroup,
  onSaved: () => void,
) {
  const [name, setName] = useState(group.name);
  const [error, setError] = useState<string>();
  const [alert, setAlert] = useState<string>();
  const { busy, run } = useGuardedAction();

  const save = () =>
    run(async () => {
      setAlert(undefined);
      const check = validateMuscleGroupName(name);
      if (!check.ok) {
        setError(check.message);
        return;
      }
      try {
        const result = await renameMuscleGroup(db, group.id, check.name);
        if (result.status === "duplicate-name") {
          setError(MUSCLE_GROUP_MESSAGES.nameTaken);
        } else if (result.status === "not-found") {
          setError(undefined);
          setAlert(MUSCLE_GROUP_MESSAGES.gone);
        } else if (result.status === "unreadable") {
          setError(undefined);
          setAlert(UNREADABLE_MUSCLE_GROUP_TEXT.explanation);
        } else {
          onSaved();
        }
      } catch (caught) {
        logEvent("error", "Renaming a muscle group failed", {
          errorName: caught instanceof Error ? caught.name : "Error",
        });
        setAlert(MUSCLE_GROUP_MESSAGES.saveFailed);
      }
    });

  return { name, setName, error, alert, busy, save };
}
