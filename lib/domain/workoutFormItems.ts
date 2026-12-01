import { PLANNED_SETS_DEFAULT, WORKOUT_MAX_ITEMS } from "./workout";

/**
 * One exercise row of the workout form. `plannedSets` is the raw text of the
 * `Sets` field, so a half-typed value survives a reorder untouched.
 */
export interface WorkoutFormItem {
  id: string;
  exerciseId: string;
  plannedSets: string;
}

export type PickerOptionState = "available" | "added" | "at-limit";

export function canAddWorkoutItem(items: readonly WorkoutFormItem[]): boolean {
  return items.length < WORKOUT_MAX_ITEMS;
}

/**
 * Appends `exerciseId` with the default set count and a new item id. Returns
 * the same array when the exercise is already in the workout or the workout
 * is full, so a fast double tap on a picker row adds it once.
 */
export function addWorkoutItem(
  items: readonly WorkoutFormItem[],
  exerciseId: string,
  generateId: () => string,
): readonly WorkoutFormItem[] {
  if (
    !canAddWorkoutItem(items) ||
    items.some((item) => item.exerciseId === exerciseId)
  ) {
    return items;
  }
  return [
    ...items,
    { id: generateId(), exerciseId, plannedSets: String(PLANNED_SETS_DEFAULT) },
  ];
}

export function removeWorkoutItem(
  items: readonly WorkoutFormItem[],
  itemId: string,
): readonly WorkoutFormItem[] {
  return items.filter((item) => item.id !== itemId);
}

/**
 * Swaps the item with its neighbour; each item keeps its `id` and its `Sets`
 * text. Returns the same array when the move would leave the list.
 */
export function moveWorkoutItem(
  items: readonly WorkoutFormItem[],
  itemId: string,
  direction: -1 | 1,
): readonly WorkoutFormItem[] {
  const from = items.findIndex((item) => item.id === itemId);
  const to = from + direction;
  if (from === -1 || to < 0 || to >= items.length) {
    return items;
  }
  const moved = [...items];
  [moved[from], moved[to]] = [moved[to], moved[from]];
  return moved;
}

export function setPlannedSetsText(
  items: readonly WorkoutFormItem[],
  itemId: string,
  plannedSets: string,
): readonly WorkoutFormItem[] {
  return items.map((item) =>
    item.id === itemId ? { ...item, plannedSets } : item,
  );
}

/**
 * Where focus goes after removing the row at `removedIndex`, as an index into
 * the remaining rows: the next row, else the previous one. `null` means the
 * list is now empty (focus goes to `Add exercise`).
 */
export function focusIndexAfterRemoval(
  remainingCount: number,
  removedIndex: number,
): number | null {
  if (remainingCount === 0) {
    return null;
  }
  return Math.min(removedIndex, remainingCount - 1);
}

/** What the polite live region says after a move. Positions are 1-based. */
export function moveAnnouncement(
  exerciseName: string,
  position: number,
  count: number,
): string {
  return `${exerciseName} moved to position ${position} of ${count}.`;
}

export function pickerOptionState(
  items: readonly WorkoutFormItem[],
  exerciseId: string,
): PickerOptionState {
  if (items.some((item) => item.exerciseId === exerciseId)) {
    return "added";
  }
  return canAddWorkoutItem(items) ? "available" : "at-limit";
}
