"use client";

import { useCallback } from "react";
import { listExercises } from "@/lib/db/listExercises";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { Exercise } from "@/lib/domain/exercise";
import { useLiveQuery, type LiveQueryState } from "./useLiveQuery";

/** Every exercise, A-Z, kept live. */
export function useExerciseList(
  db: StorvaDatabase | null,
): LiveQueryState<Exercise[]> {
  const querier = useCallback(
    () => (db ? listExercises(db) : Promise.resolve([])),
    [db],
  );
  return useLiveQuery(db ? querier : null);
}
