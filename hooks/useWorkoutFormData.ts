"use client";

import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { Exercise } from "@/lib/domain/exercise";
import { indexExerciseLibrary } from "@/lib/domain/resolveWorkoutItems";
import type { Workout } from "@/lib/domain/workout";
import { useExerciseLibrary } from "./useExerciseList";
import type { LiveQueryState } from "./useLiveQuery";
import { useWorkoutList } from "./useWorkoutList";

export interface WorkoutFormData {
  /** The readable exercises, A-Z. */
  exercises: readonly Exercise[];
  unreadableIds: ReadonlySet<unknown>;
  /** For the name check; empty until loaded. */
  existingWorkouts: readonly Workout[];
}

/**
 * What the workout form reads from the database, kept live. Its state is the
 * exercises': the form can't be shown without them.
 */
export function useWorkoutFormData(
  db: StorvaDatabase | null,
): LiveQueryState<WorkoutFormData> {
  const library = useExerciseLibrary(db);
  const workouts = useWorkoutList(db);
  if (library.status !== "ready") {
    return library;
  }
  return {
    status: "ready",
    value: {
      exercises: library.value.readable,
      unreadableIds: indexExerciseLibrary(library.value).unreadableIds,
      existingWorkouts: workouts.status === "ready" ? workouts.value : [],
    },
  };
}
