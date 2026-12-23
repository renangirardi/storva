import { z } from "zod";
import {
  computeUpdatedDefaults,
  type ExerciseDefaults,
} from "./computeUpdatedDefaults";
import { exerciseSchema, type Exercise } from "./exercise";
import type { SessionExercise } from "./workoutSession";

/** The least a record needs for its measurement type to be read. */
const readableKindSchema = z.object({
  measurement: z.object({ kind: z.string() }),
});

export type EntryFinishPlan =
  | { status: "missing-exercise" | "kind-changed" | "no-done-sets" }
  | { status: "unreadable-exercise"; issuePaths: string[] }
  | {
      status: "updated";
      /** The fields to store on the exercise. */
      changes: Partial<ExerciseDefaults>;
      /** The exercise's defaults once `changes` are stored. */
      defaults: ExerciseDefaults;
    };

function unreadable(error: z.ZodError): EntryFinishPlan {
  const paths = error.issues.map((issue) => issue.path.join("."));
  return { status: "unreadable-exercise", issuePaths: [...new Set(paths)] };
}

/**
 * The record is validated whole, so the write-back can never store a value the
 * exercise form would refuse. Rest is written only to repair a stored value
 * that fails the schema, using the session's rest (finish-keeps-rest-default).
 */
function planWriteBack(
  record: object,
  defaults: ExerciseDefaults,
  sessionRestSec: number,
): EntryFinishPlan {
  const kept = exerciseSchema.safeParse({ ...record, ...defaults });
  if (kept.success) {
    const { measurement, defaultRestSec } = kept.data;
    return {
      status: "updated",
      changes: { measurement },
      defaults: { measurement, defaultRestSec },
    };
  }
  const repaired = exerciseSchema.safeParse({
    ...record,
    ...defaults,
    defaultRestSec: sessionRestSec,
  });
  if (!repaired.success) {
    return unreadable(repaired.error);
  }
  const { measurement, defaultRestSec } = repaired.data;
  const changes = { measurement, defaultRestSec };
  return { status: "updated", changes, defaults: changes };
}

/**
 * What finishing does with one session entry's stored exercise; the first rule
 * that applies wins (unreadable-exercise-at-finish scope item 1). `record` is
 * whatever is stored, `undefined` when there is none. `entry` must come from a
 * session that passes its schema, so a failed check is the record's fault.
 * `issuePaths` are schema paths, never stored values.
 */
export function planEntryFinish(
  record: unknown,
  entry: Pick<SessionExercise, "measurementKind" | "sets" | "restSec">,
): EntryFinishPlan {
  if (record === undefined) {
    return { status: "missing-exercise" };
  }
  const readable = readableKindSchema.safeParse(record);
  if (!readable.success) {
    return unreadable(readable.error);
  }
  // Only the kind is known to be readable here. The up-only rules decide what
  // the other stored values become, and `planWriteBack` then checks them all.
  const exercise = record as Exercise;
  const result = computeUpdatedDefaults(exercise, entry);
  if (result.status !== "updated") {
    return { status: result.status };
  }
  return planWriteBack(exercise, result.defaults, entry.restSec);
}
