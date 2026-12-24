"use client";

import { useCallback } from "react";
import {
  listMuscleGroups,
  readMuscleGroupLibrary,
  type MuscleGroupLibrary,
} from "@/lib/db/listMuscleGroups";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { MuscleGroup } from "@/lib/domain/muscleGroup";
import { useLiveQuery, type LiveQueryState } from "./useLiveQuery";

/** Every readable muscle group, A-Z, kept live. */
export function useMuscleGroupList(
  db: StorvaDatabase | null,
): LiveQueryState<MuscleGroup[]> {
  const querier = useCallback(
    () => (db ? listMuscleGroups(db) : Promise.resolve([])),
    [db],
  );
  return useLiveQuery(db ? querier : null);
}

/** The readable and the unreadable muscle groups, from one live read. */
export function useMuscleGroupLibrary(
  db: StorvaDatabase | null,
): LiveQueryState<MuscleGroupLibrary> {
  const querier = useCallback(
    () =>
      db
        ? readMuscleGroupLibrary(db)
        : Promise.resolve({ readable: [], unreadable: [] }),
    [db],
  );
  return useLiveQuery(db ? querier : null);
}
