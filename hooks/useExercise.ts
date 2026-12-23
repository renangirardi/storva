"use client";

import { useCallback } from "react";
import { getExercise } from "@/lib/db/getExercise";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { ClassifiedExercise } from "@/lib/domain/classifyExerciseRecord";
import { useLiveQuery, type LiveQueryState } from "./useLiveQuery";

/**
 * One exercise, readable or not, kept live: it turns `undefined` if another
 * window deletes it. A missing `id` reads as `undefined` without touching the database.
 */
export function useExercise(
  db: StorvaDatabase | null,
  id: string | null,
): LiveQueryState<ClassifiedExercise | undefined> {
  const querier = useCallback(
    () => (db && id ? getExercise(db, id) : Promise.resolve(undefined)),
    [db, id],
  );
  return useLiveQuery(db ? querier : null);
}
