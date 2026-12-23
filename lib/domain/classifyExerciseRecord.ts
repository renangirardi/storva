import { compareNames } from "./compareNames";
import { exerciseNameSchema, exerciseSchema, type Exercise } from "./exercise";

// The readability rule (unreadable-exercise-list scope item 2). The muscle
// group ids are left out: a record damaged only there stays usable, and saving
// the edit form repairs it. The finish checks the whole record on purpose
// (`planEntryFinish`).
const readableExerciseSchema = exerciseSchema.omit({ muscleGroupIds: true });

export const UNREADABLE_EXERCISE_TEXT = {
  sectionTitle: "Unreadable exercises",
  label: "Unreadable exercise",
  explanation:
    "storva can't read this exercise, so it can't be edited. Nothing has been deleted.",
  noOthers: "No other exercises.",
} as const;

/** What may be shown of a stored exercise that can't be read. */
export interface UnreadableExercise {
  /** The stored primary key, unchanged: it may not even be a string. */
  key: IDBValidKey;
  /** The stored name, only when it passes the name rule. */
  name: string | undefined;
}

export type ClassifiedExercise =
  | { readable: true; exercise: Exercise }
  | ({
      readable: false;
      /** Schema paths such as `measurement`; never stored values. */
      issuePaths: string[];
    } & UnreadableExercise);

/** A readable record is returned exactly as stored. Never throws. */
export function classifyExerciseRecord(record: object): ClassifiedExercise {
  const parsed = readableExerciseSchema.safeParse(record);
  if (parsed.success) {
    return { readable: true, exercise: record as Exercise };
  }
  // The table's key path is `id`, so a stored record's `id` is its key.
  const { id, name } = record as { id: IDBValidKey; name?: unknown };
  const paths = parsed.error.issues.map((issue) => issue.path.join("."));
  return {
    readable: false,
    key: id,
    name: exerciseNameSchema.safeParse(name).success
      ? (name as string)
      : undefined,
    issuePaths: [...new Set(paths)],
  };
}

/** How a list of exercise names refers to one that can't be read. */
export function unreadableExerciseReference(name: string | undefined): string {
  return name === undefined
    ? UNREADABLE_EXERCISE_TEXT.label
    : `${name} (unreadable)`;
}

/**
 * Named ones first, A-Z, then the others. The sort is stable, so ties and
 * unnamed ones keep the order given (the primary-key order they were read in).
 */
export function sortUnreadableExercises(
  exercises: readonly UnreadableExercise[],
): UnreadableExercise[] {
  return [...exercises].sort((a, b) => {
    if (a.name === undefined || b.name === undefined) {
      return Number(a.name === undefined) - Number(b.name === undefined);
    }
    return compareNames(a.name, b.name);
  });
}

/** `position` is 1-based; it tells several delete buttons apart. */
export function unreadableDeleteLabel(position: number, total: number): string {
  const label = "Delete exercise that can't be read";
  return total > 1 ? `${label}, ${position} of ${total}` : label;
}
