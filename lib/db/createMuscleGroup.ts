import { isNameTaken } from "@/lib/domain/isNameTaken";
import {
  muscleGroupInputSchema,
  type MuscleGroup,
} from "@/lib/domain/muscleGroup";
import { listMuscleGroups } from "./listMuscleGroups";
import type { StorvaDatabase } from "./storvaDatabase";

export type CreateMuscleGroupResult =
  | { status: "created"; muscleGroup: MuscleGroup }
  | { status: "duplicate-name" };

export interface CreateMuscleGroupOptions {
  generateId?: () => string;
}

/**
 * Validates the name with the domain schema (throwing a `ZodError` if it is
 * invalid) and adds the group. The uniqueness check and the write share one
 * transaction, so a second window's group cannot be missed. Unreadable groups
 * reserve no name.
 */
export async function createMuscleGroup(
  db: StorvaDatabase,
  name: string,
  { generateId = () => crypto.randomUUID() }: CreateMuscleGroupOptions = {},
): Promise<CreateMuscleGroupResult> {
  const valid = muscleGroupInputSchema.parse({ id: generateId(), name });

  return db.transaction("rw", db.muscleGroups, async () => {
    if (isNameTaken(await listMuscleGroups(db), valid.name)) {
      return { status: "duplicate-name" } as const;
    }
    const id = await db.muscleGroups.add(valid);
    const muscleGroup = await db.muscleGroups.get(id);
    if (!muscleGroup) {
      throw new Error("The created muscle group could not be read back");
    }
    return { status: "created", muscleGroup } as const;
  });
}
