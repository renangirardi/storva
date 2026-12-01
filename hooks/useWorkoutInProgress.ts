"use client";

import { useCallback } from "react";
import { isWorkoutInProgress } from "@/lib/db/isWorkoutInProgress";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { useLiveQuery, type LiveQueryState } from "./useLiveQuery";

/** Whether a session of this workout is running, kept live across windows. */
export function useWorkoutInProgress(
  db: StorvaDatabase | null,
  workoutId: string,
): LiveQueryState<boolean> {
  const querier = useCallback(
    () => (db ? isWorkoutInProgress(db, workoutId) : Promise.resolve(false)),
    [db, workoutId],
  );
  return useLiveQuery(db ? querier : null);
}
