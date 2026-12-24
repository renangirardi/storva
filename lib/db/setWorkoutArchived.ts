import type { UnreadableWorkout } from "@/lib/domain/classifyWorkoutRecord";
import { isWorkoutArchived } from "@/lib/domain/workout";
import { checkStoredWorkout } from "./listWorkouts";
import type { StorvaDatabase } from "./storvaDatabase";

export type SetWorkoutArchivedResult =
  | { status: "archived" }
  | { status: "unarchived" }
  | { status: "unchanged" }
  | { status: "not-found" }
  | { status: "unreadable"; workout: UnreadableWorkout };

/**
 * Archives (`archivedAt` = `now`) or unarchives (the field is removed) one
 * workout, in one transaction on `workouts`. A stored record that can't be read
 * is refused first (`unreadable`). Already in the requested state
 * writes nothing, so `updatedAt` stays. It never reads or writes
 * `workoutSessions`: archiving is a list filter, not a lock.
 */
export async function setWorkoutArchived(
  db: StorvaDatabase,
  id: string,
  archived: boolean,
  now: Date,
): Promise<SetWorkoutArchivedResult> {
  return db.transaction("rw", db.workouts, async () => {
    const current = await db.workouts.get(id);
    if (!current) {
      return { status: "not-found" } as const;
    }
    const stored = checkStoredWorkout(current);
    if (!stored.readable) {
      const { key, name } = stored;
      return { status: "unreadable", workout: { key, name } } as const;
    }
    if (isWorkoutArchived(current) === archived) {
      return { status: "unchanged" } as const;
    }
    // Dexie deletes a property updated to `undefined`.
    await db.workouts.update(id, {
      archivedAt: archived ? now.toISOString() : undefined,
    });
    return { status: archived ? "archived" : "unarchived" } as const;
  });
}
