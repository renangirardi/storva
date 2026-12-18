import { z } from "zod";
import { createNameSchema } from "./createNameSchema";

// Limits from the muscle-group-management Feature Brief (scope items 1 and 5).
// They live in the schema, not only in the form, so an import can never store
// a group the form would refuse.
export const MUSCLE_GROUP_NAME_MAX_LENGTH = 40;

export const MUSCLE_GROUP_MESSAGES = {
  nameRequired: "Enter a name.",
  nameTooLong: `Name must be ${MUSCLE_GROUP_NAME_MAX_LENGTH} characters or fewer.`,
  nameTaken: "A muscle group with this name already exists.",
  saveFailed: "Couldn't save the muscle group. Try again.",
  deleteFailed: "Couldn't delete the muscle group. Try again.",
  gone: "This muscle group no longer exists.",
} as const;

/** Shown when a delete meets exercises linked to the group (names A-Z). */
export function muscleGroupInUseMessage(
  exerciseNames: readonly string[],
): string {
  return `This muscle group is used by these exercises: ${exerciseNames.join(", ")}. Remove it from them first.`;
}

/**
 * The groups a database starts with, in the order they are written. These are
 * names the developer chose (user data, shown as written), not UI text.
 */
export const DEFAULT_MUSCLE_GROUP_NAMES: readonly string[] = [
  "Peito",
  "Costas",
  "Ombros",
  "Bíceps",
  "Tríceps",
  "Antebraço",
  "Quadríceps",
  "Posterior de Coxa",
  "Glúteos",
  "Panturrilha",
  "Abdômen (Core)",
];

export const muscleGroupNameSchema = createNameSchema({
  maxLength: MUSCLE_GROUP_NAME_MAX_LENGTH,
  requiredMessage: MUSCLE_GROUP_MESSAGES.nameRequired,
  tooLongMessage: MUSCLE_GROUP_MESSAGES.nameTooLong,
});

/** What a write passes in: `id` and `name`; the hooks add the timestamps. */
export const muscleGroupInputSchema = z.object({
  id: z.uuid(),
  name: muscleGroupNameSchema,
});

export const muscleGroupSchema = muscleGroupInputSchema.extend({
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export type MuscleGroup = z.infer<typeof muscleGroupSchema>;
