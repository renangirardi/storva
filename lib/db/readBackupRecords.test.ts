import { afterEach, describe, expect, it, vi } from "vitest";
import {
  backupData,
  seedBackupDatabase,
  storedData,
} from "@/testing/backupFixtures";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { readBackupRecords } from "./readBackupRecords";

const NAME = "storva-read-backup";
const databases = testDatabaseFactory(NAME);
let other: IDBDatabase | undefined;

afterEach(async () => {
  vi.restoreAllMocks();
  other?.close();
  other = undefined;
  await databases.dispose();
});

/** A second window's own connection, outside this one's Dexie. */
async function openOtherWindow(): Promise<IDBDatabase> {
  other = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(NAME);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return other;
}

/** An exercise and a workout added together, as one write. */
function addPair(connection: IDBDatabase): Promise<void> {
  const curl = loadExercise("Curl");
  const arms = storedWorkout("Arms", [curl.id]);
  const transaction = connection.transaction(
    ["exercises", "workouts"],
    "readwrite",
  );
  transaction.objectStore("exercises").add(curl);
  transaction.objectStore("workouts").add(arms);
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

/** Runs `action` at the first whole-store read, in the middle of the export. */
function atFirstRead(action: () => void) {
  const original = IDBObjectStore.prototype.getAll;
  let done = false;
  return vi
    .spyOn(IDBObjectStore.prototype, "getAll")
    .mockImplementation(function (this: IDBObjectStore, ...args) {
      const request = original.apply(this, args);
      if (!done) {
        done = true;
        action();
      }
      return request;
    });
}

describe("readBackupRecords", () => {
  it("returns the four data stores in primary-key order and nothing from meta", async () => {
    const db = databases.open();
    await seedBackupDatabase(db);

    const records = await readBackupRecords(db);

    expect(records).toEqual(await storedData(db));
    expect(Object.keys(records)).toHaveLength(4);
  });

  it("returns four empty arrays from an emptied database", async () => {
    const db = databases.open();
    await db.muscleGroups.clear();

    expect(await readBackupRecords(db)).toEqual({
      exercises: [],
      workouts: [],
      workoutSessions: [],
      muscleGroups: [],
    });
  });

  it("leaves out both halves of a write another window makes during the read", async () => {
    const db = databases.open();
    await seedBackupDatabase(db);
    const connection = await openOtherWindow();
    let written = Promise.resolve();
    const read = atFirstRead(() => {
      written = addPair(connection);
    });

    const records = await readBackupRecords(db);
    await written;

    expect(read).toHaveBeenCalled();
    expect(records.exercises).toHaveLength(backupData().exercises.length);
    expect(records.workouts).toHaveLength(backupData().workouts.length);
    expect(await db.exercises.count()).toBe(3);
    expect(await db.workouts.count()).toBe(3);
  });

  it("holds both halves of a write another window made just before the read", async () => {
    const db = databases.open();
    await seedBackupDatabase(db);
    const connection = await openOtherWindow();

    const written = addPair(connection);
    const records = await readBackupRecords(db);
    await written;

    expect(records.exercises.map((e) => e.name)).toContain("Curl");
    expect(records.workouts.map((w) => w.name)).toContain("Arms");
  });
});
