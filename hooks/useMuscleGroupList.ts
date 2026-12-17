"use client";

import { useCallback } from "react";
import { listMuscleGroups } from "@/lib/db/listMuscleGroups";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { MuscleGroup } from "@/lib/domain/muscleGroup";
import { useLiveQuery, type LiveQueryState } from "./useLiveQuery";

/** Every muscle group, A-Z, kept live. */
export function useMuscleGroupList(
  db: StorvaDatabase | null,
): LiveQueryState<MuscleGroup[]> {
  const querier = useCallback(
    () => (db ? listMuscleGroups(db) : Promise.resolve([])),
    [db],
  );
  return useLiveQuery(db ? querier : null);
}
