import type { BackupData, BackupFile } from "@/lib/backup/backupFormat";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { FIXTURE_CREATED_AT, loadExercise } from "./exerciseFixtures";
import { finishedFrom, historyPushDay } from "./historyFixtures";
import { putRawRecord } from "./rawIndexedDb";
import { localTime, sessionOf, STARTED_AT } from "./sessionFixtures";
import { storedWorkout } from "./workoutFixtures";

/** The data-export Brief's criterion 1 instant: the 24th in Sao Paulo. */
export const EXPORTED_AT = "2026-12-25T01:30:00.000Z";

export const LAST_EXPORT_KEY = "lastExportAt";

const GROUP_ID = "00000000-0000-4000-8000-00000000aaa1";

/**
 * One schema-valid record of every kind: a group, two exercises, `Push day`,
 * an archived workout, and a finished and an in-progress session.
 */
export function backupData(): BackupData {
  const { bench, running, session } = historyPushDay();
  const pushDay = storedWorkout("Push day", [bench.id, running.id]);
  const archived = {
    ...storedWorkout("Old day", [bench.id]),
    archivedAt: FIXTURE_CREATED_AT,
  };
  const started = sessionOf(pushDay, [bench, running], localTime(2026, 11, 2));
  return {
    exercises: [{ ...bench, muscleGroupIds: [GROUP_ID] }, running],
    workouts: [pushDay, archived],
    workoutSessions: [session, started],
    muscleGroups: [
      {
        id: GROUP_ID,
        name: "Chest",
        createdAt: FIXTURE_CREATED_AT,
        updatedAt: FIXTURE_CREATED_AT,
      },
    ],
  };
}

export function backupFile(data: BackupData = backupData()): BackupFile {
  return {
    format: "storva-export",
    schemaVersion: 1,
    exportedAt: EXPORTED_AT,
    appVersion: "0.1.0 (e2a96cc)",
    data,
  };
}

/** The four data stores as they are stored, in primary-key order. */
export async function storedData(db: StorvaDatabase) {
  return {
    exercises: await db.exercises.toArray(),
    workouts: await db.workouts.toArray(),
    workoutSessions: await db.workoutSessions.toArray(),
    muscleGroups: await db.muscleGroups.toArray(),
  };
}

export async function lastExportAt(db: StorvaDatabase): Promise<unknown> {
  return (await db.meta.get(LAST_EXPORT_KEY))?.value;
}

/** Criterion 1's database: the seeded groups plus `backupData`'s records. */
export async function seedBackupDatabase(db: StorvaDatabase) {
  const data = backupData();
  await db.exercises.bulkAdd(data.exercises);
  await db.workouts.bulkAdd(data.workouts);
  await db.workoutSessions.bulkAdd(data.workoutSessions);
  await db.muscleGroups.bulkAdd(data.muscleGroups);
  await db.meta.put({ key: "deviceOnly", value: "stays-on-device" });
  return data;
}

/** Writes past every schema and Dexie hook, as DevTools would. */
export async function writeDamaged(
  db: StorvaDatabase,
  store: "exercises" | "workouts" | "workout_sessions" | "muscle_groups",
  record: object,
): Promise<void> {
  await db.open();
  await putRawRecord(db.name, store, record as Record<string, unknown>);
}

const STAMPS = {
  createdAt: FIXTURE_CREATED_AT,
  updatedAt: FIXTURE_CREATED_AT,
};

/**
 * Criterion 3's records: two exercises without `measurement` (one nameless,
 * under the key `5`), `Squat` and `Leg day` with a bad optional field, and a
 * `Push day` session of unknown status, next to healthy records.
 */
export async function seedDamagedBackup(db: StorvaDatabase) {
  const running = loadExercise("Running");
  const squat = loadExercise("Squat");
  const bench: Partial<typeof running> = loadExercise("Bench press");
  delete bench.measurement;
  const legDay = storedWorkout("Leg day", [squat.id]);
  const arms = storedWorkout("Arms", [running.id]);
  const session = finishedFrom(
    sessionOf(legDay, [squat], localTime(2026, 9, 1)),
  );
  const paused = {
    ...sessionOf(arms, [running], STARTED_AT),
    workoutName: "Push day",
    status: "paused",
  };
  await db.exercises.add(running);
  await db.workouts.add(arms);
  await db.workoutSessions.add(session);
  await writeDamaged(db, "exercises", bench);
  await writeDamaged(db, "exercises", { id: 5, ...STAMPS });
  await writeDamaged(db, "exercises", { ...squat, muscleGroupIds: "x" });
  await writeDamaged(db, "workouts", { ...legDay, archivedAt: "x" });
  await writeDamaged(db, "workout_sessions", paused);
  return { running, squat, bench, legDay, arms, session, paused };
}
