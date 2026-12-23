import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { Exercise } from "@/lib/domain/exercise";
import type { InProgressSession } from "@/lib/domain/workoutSession";
import { putRawRecord } from "./rawIndexedDb";
import {
  durationSet,
  loadSet,
  seedPushDaySession,
  withEntry,
} from "./sessionFixtures";

/**
 * Push day with the unreadable-exercise-at-finish Brief's sets: one done set
 * per entry, 12 kg x 8 and 40:00, with the session rests 90 and 60.
 */
export async function seedDoneSession(db: StorvaDatabase) {
  const seeded = await seedPushDaySession(db);
  const session: InProgressSession = withEntry(
    withEntry(seeded.session, 0, { sets: [loadSet(12, 8)] }),
    1,
    { sets: [durationSet(2400)] },
  );
  await db.workoutSessions.put(session);
  return { ...seeded, session };
}

/**
 * Overwrites fields of a stored exercise past every schema and Dexie hook, and
 * returns the record as it is now stored. An `undefined` field is removed.
 */
export async function damageExercise(
  db: StorvaDatabase,
  id: string,
  damage: Record<string, unknown>,
): Promise<object> {
  const record: Record<string, unknown> = {
    ...(await db.exercises.get(id)),
    ...damage,
  };
  for (const [key, value] of Object.entries(damage)) {
    if (value === undefined) {
      delete record[key];
    }
  }
  await putRawRecord(db.name, db.exercises.name, record);
  return record;
}

/** Writes records whatever their shape: the typed table refuses them. */
export async function addRawExercises(
  db: StorvaDatabase,
  ...records: object[]
): Promise<void> {
  await db.table(db.exercises.name).bulkAdd(records);
}

/** The unreadable-exercise-list Brief's damaged record: no `measurement`. */
export function withNullMeasurement(exercise: Exercise): object {
  return { ...exercise, measurement: null };
}
