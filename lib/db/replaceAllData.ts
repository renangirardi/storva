import type { BackupData } from "@/lib/backup/backupFormat";
import { dataTables } from "./dataTables";
import type { StorvaDatabase } from "./storvaDatabase";

/**
 * Replaces the four data stores with `data` in one transaction: everything or
 * nothing (ADR 0008). Records are added, never updated, so the timestamp hooks
 * keep the ones they bring.
 */
export function replaceAllData(
  db: StorvaDatabase,
  data: BackupData,
): Promise<void> {
  return db.transaction("rw", dataTables(db), async () => {
    await Promise.all(dataTables(db).map((table) => table.clear()));
    await db.exercises.bulkAdd(data.exercises);
    await db.workouts.bulkAdd(data.workouts);
    await db.workoutSessions.bulkAdd(data.workoutSessions);
    await db.muscleGroups.bulkAdd(data.muscleGroups);
  });
}
