import type { MuscleGroup } from "./muscleGroup";
import { sortByName } from "./sortByName";

/**
 * The muscle groups an exercise is linked to, A-Z. Reads `muscleGroupIds` as
 * stored, so an absent or malformed value, and an id with no group, show
 * nothing instead of crashing.
 */
export function exerciseMuscleGroups(
  exercise: { muscleGroupIds?: unknown },
  groups: readonly MuscleGroup[],
): MuscleGroup[] {
  const { muscleGroupIds } = exercise;
  if (!Array.isArray(muscleGroupIds)) {
    return [];
  }
  return sortByName(groups.filter(({ id }) => muscleGroupIds.includes(id)));
}
