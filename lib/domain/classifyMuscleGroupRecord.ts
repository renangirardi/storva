import { sortNamedFirst } from "./compareNames";
import {
  muscleGroupNameSchema,
  muscleGroupSchema,
  type MuscleGroup,
} from "./muscleGroup";

// The readability rule (unreadable-muscle-group-records scope item 1): the
// whole record, no field left out.

export const UNREADABLE_MUSCLE_GROUP_TEXT = {
  sectionTitle: "Unreadable muscle groups",
  label: "Unreadable muscle group",
  explanation:
    "storva can't read this muscle group, so it can't be renamed or chosen. " +
    "Nothing has been deleted.",
  noOthers: "No other muscle groups.",
  notShownOnExercises:
    "It isn't shown on them. Open each one, check its muscle groups and save it.",
} as const;

/** What may be shown of a stored muscle group that can't be read. */
export interface UnreadableMuscleGroup {
  /** The stored primary key, unchanged: it may not even be a string. */
  key: IDBValidKey;
  /** The stored name, only when it passes the name rule. */
  name: string | undefined;
}

export type ClassifiedMuscleGroup =
  | { readable: true; muscleGroup: MuscleGroup }
  | ({
      readable: false;
      /** Schema paths such as `name`; never stored values. */
      issuePaths: string[];
    } & UnreadableMuscleGroup);

/** A readable record is returned exactly as stored. Never throws. */
export function classifyMuscleGroupRecord(
  record: object,
): ClassifiedMuscleGroup {
  const parsed = muscleGroupSchema.safeParse(record);
  if (parsed.success) {
    return { readable: true, muscleGroup: record as MuscleGroup };
  }
  // The table's key path is `id`, so a stored record's `id` is its key.
  const { id, name } = record as { id: IDBValidKey; name?: unknown };
  const paths = parsed.error.issues.map((issue) => issue.path.join("."));
  return {
    readable: false,
    key: id,
    name: muscleGroupNameSchema.safeParse(name).success
      ? (name as string)
      : undefined,
    issuePaths: [...new Set(paths)],
  };
}

/** Named ones first, A-Z; ties and unnamed ones keep the order given. */
export function sortUnreadableMuscleGroups(
  groups: readonly UnreadableMuscleGroup[],
): UnreadableMuscleGroup[] {
  return sortNamedFirst(groups);
}

/** `position` is 1-based; it tells several delete buttons apart. */
export function unreadableMuscleGroupDeleteLabel(
  position: number,
  total: number,
): string {
  const label = "Delete muscle group that can't be read";
  return total > 1 ? `${label}, ${position} of ${total}` : label;
}

export function unreadableMuscleGroupConfirmationMessage(
  name: string | undefined,
): string {
  const subject =
    name === undefined ? "the muscle group that can't be read" : `"${name}"`;
  return `Delete ${subject}? This can't be undone.`;
}
