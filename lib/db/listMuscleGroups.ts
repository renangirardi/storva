import {
  classifyMuscleGroupRecord,
  sortUnreadableMuscleGroups,
  type ClassifiedMuscleGroup,
  type UnreadableMuscleGroup,
} from "@/lib/domain/classifyMuscleGroupRecord";
import type { MuscleGroup } from "@/lib/domain/muscleGroup";
import { sortByName } from "@/lib/domain/sortByName";
import { logUnreadableRecord } from "./logUnreadableRecord";
import type { StorvaDatabase } from "./storvaDatabase";

export interface MuscleGroupLibrary {
  /** A-Z by name, each exactly as stored. */
  readable: MuscleGroup[];
  unreadable: UnreadableMuscleGroup[];
}

/** `classifyMuscleGroupRecord`, logging a record that can't be read. */
export function checkStoredMuscleGroup(record: object): ClassifiedMuscleGroup {
  const classified = classifyMuscleGroupRecord(record);
  if (!classified.readable) {
    logUnreadableRecord(classified.key, classified.issuePaths, "muscle-group");
  }
  return classified;
}

/**
 * Every muscle group, each checked on its own so an unreadable one never
 * breaks the others. A database error rejects; it is never reported as
 * unreadable. Sorted in memory: no name index.
 */
export async function readMuscleGroupLibrary(
  db: StorvaDatabase,
): Promise<MuscleGroupLibrary> {
  const readable: MuscleGroup[] = [];
  const unreadable: UnreadableMuscleGroup[] = [];
  for (const record of await db.muscleGroups.toArray()) {
    const classified = checkStoredMuscleGroup(record);
    if (classified.readable) {
      readable.push(classified.muscleGroup);
      continue;
    }
    const { key, name } = classified;
    unreadable.push({ key, name });
  }
  return {
    readable: sortByName(readable),
    unreadable: sortUnreadableMuscleGroups(unreadable),
  };
}

/** The readable muscle groups, A-Z by name. */
export async function listMuscleGroups(
  db: StorvaDatabase,
): Promise<MuscleGroup[]> {
  return (await readMuscleGroupLibrary(db)).readable;
}
