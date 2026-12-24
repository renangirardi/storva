// @vitest-environment node
// jsdom's binary values are not the ones fake-indexeddb accepts as keys, so
// these cases run outside jsdom (data-export criterion 3).
import { afterEach, describe, expect, it } from "vitest";
import { describeBackupDamage } from "@/lib/backup/describeBackupDamage";
import { prepareBackupData } from "@/lib/backup/prepareBackupData";
import { serializeBackup } from "@/lib/backup/serializeBackup";
import { EXPORTED_AT, writeDamaged } from "@/testing/backupFixtures";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { readBackupRecords } from "./readBackupRecords";

const databases = testDatabaseFactory("storva-backup-binary-key");

afterEach(async () => {
  await databases.dispose();
});

const KEYS: [string, IDBValidKey][] = [
  ["a number", 5],
  ["a Date", new Date("2026-01-01T00:00:00.000Z")],
  ["an array", ["a", 1]],
  ["binary", new Uint8Array([1, 2])],
];

const STORES = [
  ["exercises", "Exercises"],
  ["workouts", "Workouts"],
  ["workout_sessions", "Training sessions"],
  ["muscle_groups", "Muscle groups"],
] as const;

describe("damaged records under keys that are not strings", () => {
  describe.each(STORES)("in %s", (store, title) => {
    it.each(KEYS)("are listed and left out under %s", async (_, id) => {
      const db = databases.open();
      await db.muscleGroups.clear();
      await writeDamaged(db, store, { id });

      const prepared = prepareBackupData(await readBackupRecords(db));
      const file = serializeBackup({
        data: prepared.data,
        exportedAt: EXPORTED_AT,
        appVersion: "1",
      });

      expect(prepared.leftOut).toHaveLength(1);
      expect(describeBackupDamage(prepared)).toEqual([
        {
          heading: "Left out of the backup:",
          lines: [`${title} (1): 1 with no readable name`],
        },
      ]);
      expect(file.ok).toBe(true);
      expect(await db.table(store).count()).toBe(1);
    });
  });
});
