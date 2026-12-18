import { z } from "zod";
import { createNameSchema } from "./createNameSchema";
import { normalizeName } from "./normalizeName";

// Ranges from the exercise-management Feature Brief (scope item 5). They live
// in the schema, not only in the form, so a default write-back or an import
// can never store a value the form would refuse.
export const EXERCISE_NAME_MAX_LENGTH = 60;
export const LOAD_MIN_KG = 0;
export const LOAD_MAX_KG = 500;
export const LOAD_STEP_KG = 0.25;
export const REPS_MIN = 1;
export const REPS_MAX = 100;
export const DURATION_MIN_SEC = 1;
export const DURATION_MAX_SEC = 4 * 60 * 60;
export const REST_MIN_SEC = 0;
export const REST_MAX_SEC = 30 * 60;

export const EXERCISE_MESSAGES = {
  nameRequired: "Enter a name.",
  nameTooLong: `Name must be ${EXERCISE_NAME_MAX_LENGTH} characters or fewer.`,
  nameTaken: "An exercise with this name already exists.",
  loadRequired: "Enter a load in kg.",
  loadNotANumber: "Load must be a number.",
  loadRange: `Load must be between ${LOAD_MIN_KG} and ${LOAD_MAX_KG} kg.`,
  loadStep: `Load must be in steps of ${LOAD_STEP_KG} kg.`,
  repsRequired: "Enter the number of reps.",
  repsRange: `Reps must be a whole number from ${REPS_MIN} to ${REPS_MAX}.`,
  durationRequired: "Enter a duration.",
  durationRange: "Duration must be between 0:01 and 4:00:00.",
  restRequired: "Enter a rest time in seconds.",
  restNotWhole: "Rest must be a whole number of seconds.",
  restRange: `Rest must be between ${REST_MIN_SEC} and ${REST_MAX_SEC} seconds.`,
  muscleGroupsRequired: "Choose at least one muscle group.",
  muscleGroupMissing:
    "A chosen muscle group no longer exists. Check your choice and save again.",
  // Duration only: rest is a single seconds field.
  wholeMinutesSeconds: "Minutes and seconds must be whole numbers.",
  secondsRange: "Seconds must be from 0 to 59.",
} as const;

/** The same normalisation workout names use. */
export const normalizeExerciseName = normalizeName;

// Multiples of 0.25 are exact in binary floating point, so this has no
// rounding false negatives for valid input (12.25, 0.75).
function isLoadStep(kg: number): boolean {
  return Number.isInteger(kg / LOAD_STEP_KG);
}

// `-0` passes every range check but would be stored as negative zero. The
// form is no longer the only writer (a session write-back and an import go
// straight through these schemas), so the schemas themselves turn it into 0.
function withoutNegativeZero(value: number): number {
  return value + 0;
}

export const exerciseNameSchema = createNameSchema({
  maxLength: EXERCISE_NAME_MAX_LENGTH,
  requiredMessage: EXERCISE_MESSAGES.nameRequired,
  tooLongMessage: EXERCISE_MESSAGES.nameTooLong,
});

export const loadMeasurementSchema = z.object({
  kind: z.literal("load"),
  defaultLoadKg: z
    .number({ error: EXERCISE_MESSAGES.loadNotANumber })
    .min(LOAD_MIN_KG, { error: EXERCISE_MESSAGES.loadRange })
    .max(LOAD_MAX_KG, { error: EXERCISE_MESSAGES.loadRange })
    .refine(isLoadStep, { error: EXERCISE_MESSAGES.loadStep })
    .overwrite(withoutNegativeZero),
  defaultReps: z
    .number({ error: EXERCISE_MESSAGES.repsRange })
    .int({ error: EXERCISE_MESSAGES.repsRange })
    .min(REPS_MIN, { error: EXERCISE_MESSAGES.repsRange })
    .max(REPS_MAX, { error: EXERCISE_MESSAGES.repsRange })
    .overwrite(withoutNegativeZero),
});

export const durationMeasurementSchema = z.object({
  kind: z.literal("duration"),
  defaultDurationSec: z
    .number({ error: EXERCISE_MESSAGES.durationRange })
    .int({ error: EXERCISE_MESSAGES.wholeMinutesSeconds })
    .min(DURATION_MIN_SEC, { error: EXERCISE_MESSAGES.durationRange })
    .max(DURATION_MAX_SEC, { error: EXERCISE_MESSAGES.durationRange })
    .overwrite(withoutNegativeZero),
});

export const measurementSchema = z.discriminatedUnion("kind", [
  loadMeasurementSchema,
  durationMeasurementSchema,
]);

export const defaultRestSecSchema = z
  .number({ error: EXERCISE_MESSAGES.restNotWhole })
  .int({ error: EXERCISE_MESSAGES.restNotWhole })
  .min(REST_MIN_SEC, { error: EXERCISE_MESSAGES.restRange })
  .max(REST_MAX_SEC, { error: EXERCISE_MESSAGES.restRange })
  .overwrite(withoutNegativeZero);

function hasNoDuplicates(ids: readonly string[]): boolean {
  return new Set(ids).size === ids.length;
}

/** Muscle group ids, each once. Order carries no meaning. */
const muscleGroupIdsSchema = z.array(z.uuid()).refine(hasNoDuplicates);

/**
 * The fields a user (or a write-back, or an import) supplies. Absent and `[]`
 * both mean "no muscle groups", so exercises stored before
 * `exercise-muscle-groups` stay valid; `exerciseSaveInputSchema` is the rule
 * for a create or an edit.
 */
export const exerciseInputSchema = z.object({
  name: exerciseNameSchema,
  measurement: measurementSchema,
  defaultRestSec: defaultRestSecSchema,
  muscleGroupIds: muscleGroupIdsSchema.optional(),
});

/** What a create or an edit must carry: at least one muscle group id. */
export const exerciseSaveInputSchema = exerciseInputSchema.extend({
  muscleGroupIds: z
    .array(z.uuid())
    .min(1, { error: EXERCISE_MESSAGES.muscleGroupsRequired })
    .refine(hasNoDuplicates),
});

/**
 * A stored exercise (architecture 4.3). Name uniqueness is not expressible
 * here: it depends on the other records, so the repository checks it inside
 * the write transaction.
 */
export const exerciseSchema = exerciseInputSchema.extend({
  id: z.uuid(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export type Exercise = z.infer<typeof exerciseSchema>;
export type ExerciseInput = z.infer<typeof exerciseInputSchema>;
export type ExerciseSaveInput = z.infer<typeof exerciseSaveInputSchema>;
export type Measurement = z.infer<typeof measurementSchema>;
export type MeasurementKind = Measurement["kind"];
