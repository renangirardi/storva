import { sortNamedFirst } from "./compareNames";
import { workoutNameSchema, workoutSchema, type Workout } from "./workout";

// The readability rule (unreadable-workout-list scope item 1). `archivedAt` is
// left out: a record damaged only there stays usable, and unarchiving repairs
// it.
const readableWorkoutSchema = workoutSchema.omit({ archivedAt: true });

export const UNREADABLE_WORKOUT_TEXT = {
  sectionTitle: "Unreadable workouts",
  label: "Unreadable workout",
  explanation:
    "storva can't read this workout, so it can't be edited or started. Nothing has been deleted.",
  noOthers: "No other workouts.",
  othersArchived: "All your other workouts are archived.",
  deleteInWorkouts:
    "Unreadable workouts can't be edited. Delete them in Workouts instead.",
} as const;

/** What may be shown of a stored workout that can't be read. */
export interface UnreadableWorkout {
  /** The stored primary key, unchanged: it may not even be a string. */
  key: IDBValidKey;
  /** The stored name, only when it passes the name rule. */
  name: string | undefined;
}

export type ClassifiedWorkout =
  | { readable: true; workout: Workout }
  | ({
      readable: false;
      /** Schema paths such as `items.0`; never stored values. */
      issuePaths: string[];
    } & UnreadableWorkout);

/** A readable record is returned exactly as stored. Never throws. */
export function classifyWorkoutRecord(record: object): ClassifiedWorkout {
  const parsed = readableWorkoutSchema.safeParse(record);
  if (parsed.success) {
    return { readable: true, workout: record as Workout };
  }
  // The table's key path is `id`, so a stored record's `id` is its key.
  const { id, name } = record as { id: IDBValidKey; name?: unknown };
  const paths = parsed.error.issues.map((issue) => issue.path.join("."));
  return {
    readable: false,
    key: id,
    name: workoutNameSchema.safeParse(name).success
      ? (name as string)
      : undefined,
    issuePaths: [...new Set(paths)],
  };
}

/** How a list of workout names refers to one that can't be read. */
export function unreadableWorkoutReference(name: string | undefined): string {
  return name === undefined
    ? UNREADABLE_WORKOUT_TEXT.label
    : `${name} (unreadable)`;
}

/** Named ones first, A-Z; ties and unnamed ones keep the order given. */
export function sortUnreadableWorkouts(
  workouts: readonly UnreadableWorkout[],
): UnreadableWorkout[] {
  return sortNamedFirst(workouts);
}

/** `position` is 1-based; it tells several delete buttons apart. */
export function unreadableWorkoutDeleteLabel(
  position: number,
  total: number,
): string {
  const label = "Delete workout that can't be read";
  return total > 1 ? `${label}, ${position} of ${total}` : label;
}

/**
 * What `/workouts` says in place of an empty active list, when there is at
 * least one readable or unreadable workout to tell apart from "none".
 */
export function noActiveWorkoutsText(
  readableCount: number,
  unreadableCount: number,
): string {
  if (unreadableCount > 0) {
    return readableCount === 0
      ? UNREADABLE_WORKOUT_TEXT.noOthers
      : UNREADABLE_WORKOUT_TEXT.othersArchived;
  }
  return readableCount === 0
    ? "No workouts yet."
    : "All your workouts are archived.";
}
