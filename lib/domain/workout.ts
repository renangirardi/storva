import { z } from "zod";
import { createNameSchema } from "./createNameSchema";

// Limits from the workout-management Feature Brief (scope items 1 and 5).
// They live in the schema, not only in the form, so an import can never store
// a workout the form would refuse.
export const WORKOUT_NAME_MAX_LENGTH = 60;
export const WORKOUT_MIN_ITEMS = 1;
export const WORKOUT_MAX_ITEMS = 30;
export const PLANNED_SETS_MIN = 1;
export const PLANNED_SETS_MAX = 20;
export const PLANNED_SETS_DEFAULT = 3;
// What a `Sets` field may hold once trimmed: plain digits only. `+3`, `3.0`,
// `3,0` and `-1` are not read as numbers, so what is stored is exactly what
// was typed. Shared by Save validation and the stepper so they cannot drift.
export const PLANNED_SETS_DIGITS_PATTERN = /^\d+$/;

export const WORKOUT_MESSAGES = {
  nameRequired: "Enter a name.",
  nameTooLong: `Name must be ${WORKOUT_NAME_MAX_LENGTH} characters or fewer.`,
  nameTaken: "A workout with this name already exists.",
  itemsRequired: "Add at least one exercise.",
  itemsTooMany: `A workout can have at most ${WORKOUT_MAX_ITEMS} exercises.`,
  missingExercises: "Remove the missing exercises before saving.",
  unreadableExercises: "Remove the unreadable exercises before saving.",
  missingAndUnreadableExercises:
    "Remove the missing and unreadable exercises before saving.",
  setsRequired: "Enter the number of sets.",
  setsRange: `Sets must be a whole number from ${PLANNED_SETS_MIN} to ${PLANNED_SETS_MAX}.`,
  // Never shown by the form (the picker cannot add a duplicate); it is what
  // any other writer, such as an import, is refused with.
  duplicateExercise: "An exercise can appear only once in a workout.",
} as const;

export const workoutNameSchema = createNameSchema({
  maxLength: WORKOUT_NAME_MAX_LENGTH,
  requiredMessage: WORKOUT_MESSAGES.nameRequired,
  tooLongMessage: WORKOUT_MESSAGES.nameTooLong,
});

export const plannedSetsSchema = z
  .number({ error: WORKOUT_MESSAGES.setsRange })
  .int({ error: WORKOUT_MESSAGES.setsRange })
  .min(PLANNED_SETS_MIN, { error: WORKOUT_MESSAGES.setsRange })
  .max(PLANNED_SETS_MAX, { error: WORKOUT_MESSAGES.setsRange });

/**
 * One exercise in a workout. `plannedSets` is a plan for this workout only,
 * never an exercise default: a finished session does not write it back.
 */
export const workoutItemSchema = z.object({
  id: z.uuid(),
  exerciseId: z.uuid(),
  plannedSets: plannedSetsSchema,
});

function hasNoRepeatedExercise(
  items: readonly { exerciseId: string }[],
): boolean {
  return new Set(items.map((item) => item.exerciseId)).size === items.length;
}

/** Array order is the workout's exercise order. */
export const workoutItemsSchema = z
  .array(workoutItemSchema)
  .min(WORKOUT_MIN_ITEMS, { error: WORKOUT_MESSAGES.itemsRequired })
  .max(WORKOUT_MAX_ITEMS, { error: WORKOUT_MESSAGES.itemsTooMany })
  .refine(hasNoRepeatedExercise, {
    error: WORKOUT_MESSAGES.duplicateExercise,
  });

/** The fields a user (or an import) supplies. */
export const workoutInputSchema = z.object({
  name: workoutNameSchema,
  items: workoutItemsSchema,
});

/**
 * A stored workout (architecture 4.3). Name uniqueness and "every
 * `exerciseId` exists" depend on other records, so the repository checks them
 * inside the write transaction. `name` and `items[].exerciseId` are also what
 * `exercise-management` reads to block an exercise delete.
 */
export const workoutSchema = workoutInputSchema.extend({
  id: z.uuid(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  /**
   * When the workout was archived (workout-archive). Absent means active; it
   * is never `null` or empty, unarchiving removes the field.
   */
  archivedAt: z.iso.datetime().optional(),
});

export type Workout = z.infer<typeof workoutSchema>;

export type WorkoutInput = z.infer<typeof workoutInputSchema>;
export type WorkoutItem = z.infer<typeof workoutItemSchema>;

/** Why a write refused a workout's exercises. */
export type UnusableExercises =
  | { status: "missing-exercises"; exerciseIds: readonly string[] }
  | {
      status: "unreadable-exercises";
      unreadableIds: readonly string[];
      missingIds: readonly string[];
    };

/**
 * Archived exactly when `archivedAt` is present. A malformed stored value
 * still reads as archived: it alone does not make a workout unreadable
 * (`classifyWorkoutRecord`), and unarchiving removes it.
 */
export function isWorkoutArchived(
  workout: Pick<Workout, "archivedAt">,
): boolean {
  return workout.archivedAt !== undefined;
}
