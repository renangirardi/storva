import type { Workout, WorkoutItem } from "@/lib/domain/workout";
import type { WorkoutFormItem } from "@/lib/domain/workoutFormItems";
import { FIXTURE_CREATED_AT, fixtureId } from "./exerciseFixtures";

/**
 * A schema-valid stored workout using `exerciseIds` in order. Each item gets
 * a fresh fixture id and `plannedSets` (3 unless given per position).
 */
export function storedWorkout(
  name: string,
  exerciseIds: readonly string[],
  {
    id = fixtureId(),
    plannedSets = [],
  }: { id?: string; plannedSets?: readonly number[] } = {},
): Workout {
  return {
    id,
    name,
    items: exerciseIds.map((exerciseId, index): WorkoutItem => ({
      id: fixtureId(),
      exerciseId,
      plannedSets: plannedSets[index] ?? 3,
    })),
    createdAt: FIXTURE_CREATED_AT,
    updatedAt: FIXTURE_CREATED_AT,
  };
}

/** A form row for `exerciseId`, with its `Sets` text (default `"3"`). */
export function formItem(
  exerciseId: string,
  plannedSets = "3",
  id = fixtureId(),
): WorkoutFormItem {
  return { id, exerciseId, plannedSets };
}

/**
 * A `workout_sessions` record with only the fields `workout-management`
 * reads (`status`, `workoutId`). The session schema belongs to
 * `workout-session`.
 */
export function workoutSessionRecord(
  id: string,
  status: string,
  workoutId: string,
) {
  return { id, status, workoutId } as never;
}

/** Deterministic ids for code that generates item ids. */
export function sequentialIds(): () => string {
  return () => fixtureId();
}
