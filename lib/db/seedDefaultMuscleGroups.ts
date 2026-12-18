import type { Table } from "dexie";
import { DEFAULT_MUSCLE_GROUP_NAMES } from "@/lib/domain/muscleGroup";

/**
 * Writes the default muscle groups, in order, each with a new UUID. Called
 * only from the version-2 `upgrade` and `populate` steps, so it runs once per
 * database. Timestamps come from the table's `creating` hook.
 */
export async function seedDefaultMuscleGroups(
  table: Table<{ id: string; name: string }, string>,
): Promise<void> {
  await table.bulkAdd(
    DEFAULT_MUSCLE_GROUP_NAMES.map((name) => ({
      id: crypto.randomUUID(),
      name,
    })),
  );
}
