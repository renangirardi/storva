"use client";

import { useCallback } from "react";
import {
  listWorkouts,
  readWorkoutLibrary,
  type WorkoutLibrary,
} from "@/lib/db/listWorkouts";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { Workout } from "@/lib/domain/workout";
import { useLiveQuery, type LiveQueryState } from "./useLiveQuery";

/** Every readable workout, A-Z, kept live. */
export function useWorkoutList(
  db: StorvaDatabase | null,
): LiveQueryState<Workout[]> {
  const querier = useCallback(
    () => (db ? listWorkouts(db) : Promise.resolve([])),
    [db],
  );
  return useLiveQuery(db ? querier : null);
}

/** The readable and the unreadable workouts, from one live read. */
export function useWorkoutLibrary(
  db: StorvaDatabase | null,
): LiveQueryState<WorkoutLibrary> {
  const querier = useCallback(
    () =>
      db
        ? readWorkoutLibrary(db)
        : Promise.resolve({ readable: [], unreadable: [] }),
    [db],
  );
  return useLiveQuery(db ? querier : null);
}
