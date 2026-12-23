import type { Exercise } from "./exercise";
import { exerciseLabel, type ExerciseLookup } from "./resolveWorkoutItems";

/**
 * `3 exercises · Bench press, Squat, Running`, in workout order: what follows
 * the workout name in the `/workouts` row link's accessible name. Not shown on
 * screen (docs/features/workouts-exercise-badges.md, scope item 7). Planned
 * sets are left out on purpose.
 */
export function formatWorkoutSummary(
  items: readonly { exerciseId: string }[],
  exercisesById: ReadonlyMap<string, Pick<Exercise, "name">>,
  unreadableIds: ReadonlySet<unknown> = new Set(),
): string {
  const count = `${items.length} ${items.length === 1 ? "exercise" : "exercises"}`;
  const names = items
    .map(({ exerciseId }) =>
      exerciseLabel(
        exercisesById.get(exerciseId),
        unreadableIds.has(exerciseId),
      ),
    )
    .join(", ");
  return names === "" ? count : `${count} · ${names}`;
}

/** The accessible name of a `/workouts` row link: the name, then the summary. */
export function workoutRowLabel(
  workout: { name: string; items: readonly { exerciseId: string }[] },
  { exercisesById, unreadableIds }: ExerciseLookup,
): string {
  const { name, items } = workout;
  return `${name} ${formatWorkoutSummary(items, exercisesById, unreadableIds)}`;
}
