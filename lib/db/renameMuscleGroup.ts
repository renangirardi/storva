import { isNameTaken } from "@/lib/domain/isNameTaken";
import {
  muscleGroupNameSchema,
  type MuscleGroup,
} from "@/lib/domain/muscleGroup";
import { checkStoredMuscleGroup, listMuscleGroups } from "./listMuscleGroups";
import type { StorvaDatabase } from "./storvaDatabase";

export type RenameMuscleGroupResult =
  | { status: "renamed"; muscleGroup: MuscleGroup }
  | { status: "not-found" }
  | { status: "unreadable" }
  | { status: "duplicate-name" };

/**
 * Validates the name (throwing a `ZodError` if invalid) and writes only
 * `name`. Saving the unchanged name writes nothing. Renaming to the same name
 * with other casing is not a clash with itself. A record that can't be read by
 * now is left as it is, and unreadable ones reserve no name.
 */
export async function renameMuscleGroup(
  db: StorvaDatabase,
  id: string,
  name: string,
): Promise<RenameMuscleGroupResult> {
  const valid = muscleGroupNameSchema.parse(name);

  return db.transaction("rw", db.muscleGroups, async () => {
    const current = await db.muscleGroups.get(id);
    if (!current) {
      return { status: "not-found" } as const;
    }
    if (!checkStoredMuscleGroup(current).readable) {
      return { status: "unreadable" } as const;
    }
    if (valid === current.name) {
      return { status: "renamed", muscleGroup: current } as const;
    }
    if (isNameTaken(await listMuscleGroups(db), valid, id)) {
      return { status: "duplicate-name" } as const;
    }
    await db.muscleGroups.update(id, { name: valid });
    const muscleGroup = await db.muscleGroups.get(id);
    if (!muscleGroup) {
      throw new Error("The renamed muscle group could not be read back");
    }
    return { status: "renamed", muscleGroup } as const;
  });
}
