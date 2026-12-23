"use client";

import { useCallback } from "react";
import {
  listExercises,
  readExerciseLibrary,
  type ExerciseLibrary,
} from "@/lib/db/listExercises";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { Exercise } from "@/lib/domain/exercise";
import { useLiveQuery, type LiveQueryState } from "./useLiveQuery";

/** Every readable exercise, A-Z, kept live. */
export function useExerciseList(
  db: StorvaDatabase | null,
): LiveQueryState<Exercise[]> {
  const querier = useCallback(
    () => (db ? listExercises(db) : Promise.resolve([])),
    [db],
  );
  return useLiveQuery(db ? querier : null);
}

/** The readable and the unreadable exercises, from one live read. */
export function useExerciseLibrary(
  db: StorvaDatabase | null,
): LiveQueryState<ExerciseLibrary> {
  const querier = useCallback(
    () =>
      db
        ? readExerciseLibrary(db)
        : Promise.resolve({ readable: [], unreadable: [] }),
    [db],
  );
  return useLiveQuery(db ? querier : null);
}
