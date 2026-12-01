import type { Exercise } from "./exercise";
import { exerciseLabel } from "./resolveWorkoutItems";

/**
 * `3 exercises · Bench press, Squat, Running`, in workout order. Planned sets
 * are left out on purpose: they would make the line too long to scan.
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
