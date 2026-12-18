import { muscleGroupNameSchema } from "./muscleGroup";

export type MuscleGroupNameCheck =
  { ok: true; name: string } | { ok: false; message: string };

/** The normalised name, or the message the field shows for the first problem. */
export function validateMuscleGroupName(input: string): MuscleGroupNameCheck {
  const result = muscleGroupNameSchema.safeParse(input);
  if (result.success) {
    return { ok: true, name: result.data };
  }
  return { ok: false, message: result.error.issues[0].message };
}
