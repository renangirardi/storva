import type { Exercise } from "./exercise";
import { exerciseLabel } from "./resolveWorkoutItems";

/**
 * `3 exercises · Bench press, Squat, Running`, in workout order: what follows
 * the workout name in the `/workouts` row link's accessible name. Not shown on
 * screen (docs/features/workouts-exercise-badges.md, scope item 7). Planned
 * sets are left out on purpose.
 */
export function formatWorkoutSummary(
  items: readonly { exerciseId: string }[],
  exercisesById: ReadonlyMap<string, Pick<Exercise, "name">>,
): string {
  const count = `${items.length} ${items.length === 1 ? "exercise" : "exercises"}`;
  const names = items
    .map((item) => exerciseLabel(exercisesById.get(item.exerciseId)))
    .join(", ");
  return names === "" ? count : `${count} · ${names}`;
}
