import { afterEach, describe, expect, it, vi } from "vitest";
import {
  backupData,
  seedBackupDatabase,
  storedData,
} from "@/testing/backupFixtures";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { spyOnStore } from "@/testing/rawIndexedDb";
import { readDeviceData } from "./readDeviceData";
import { replaceAllData } from "./replaceAllData";

const databases = testDatabaseFactory("storva-replace-all");

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

describe("replaceAllData", () => {
  it("leaves only the new records, timestamps kept, and meta alone", async () => {
    const db = databases.open();
    await seedBackupDatabase(db);
    const data = backupData();

    await replaceAllData(db, data);

    const stored = await storedData(db);
    expect(stored.muscleGroups).toEqual(data.muscleGroups);
    expect(stored.exercises).toHaveLength(2);
    expect(stored.exercises).toEqual(expect.arrayContaining(data.exercises));
    expect(await db.meta.count()).toBe(1);
    expect((await readDeviceData(db)).counts.muscleGroups).toBe(1);
  });

  it("changes nothing when the last store can't be written", async () => {
    const db = databases.open();
    await seedBackupDatabase(db);
    const before = await storedData(db);
    spyOnStore("muscle_groups", "add", () => true);

    await expect(replaceAllData(db, backupData())).rejects.toThrow();

    expect(await storedData(db)).toEqual(before);
  });
});
