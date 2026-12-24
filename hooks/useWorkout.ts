"use client";

import { useCallback } from "react";
import { getWorkout } from "@/lib/db/getWorkout";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { ClassifiedWorkout } from "@/lib/domain/classifyWorkoutRecord";
import { useLiveQuery, type LiveQueryState } from "./useLiveQuery";

/**
 * One workout, kept live: it turns `undefined` if another window deletes it.
 * A missing `id` reads as `undefined` without touching the database.
 */
export function useWorkout(
  db: StorvaDatabase | null,
  id: string | null,
): LiveQueryState<ClassifiedWorkout | undefined> {
  const querier = useCallback(
    () => (db && id ? getWorkout(db, id) : Promise.resolve(undefined)),
    [db, id],
  );
  return useLiveQuery(db ? querier : null);
}
