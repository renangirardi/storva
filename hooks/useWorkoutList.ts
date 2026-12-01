"use client";

import { useCallback } from "react";
import { listWorkouts } from "@/lib/db/listWorkouts";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { Workout } from "@/lib/domain/workout";
import { useLiveQuery, type LiveQueryState } from "./useLiveQuery";

/** Every workout, A-Z, kept live. */
export function useWorkoutList(
  db: StorvaDatabase | null,
): LiveQueryState<Workout[]> {
  const querier = useCallback(
    () => (db ? listWorkouts(db) : Promise.resolve([])),
    [db],
  );
  return useLiveQuery(db ? querier : null);
}
