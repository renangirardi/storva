import Dexie from "dexie";
import { afterEach, describe, expect, it } from "vitest";
import {
  saveStoragePersistence,
  STORAGE_PERSISTENCE_META_KEY,
} from "./saveStoragePersistence";
import { StorvaDatabase } from "./storvaDatabase";

const TEST_DATABASE_NAME = "storva-persistence-test";

let database: StorvaDatabase | undefined;

function createDatabase(): StorvaDatabase {
  database = new StorvaDatabase({ name: TEST_DATABASE_NAME });
  return database;
}

afterEach(async () => {
  database?.close();
  database = undefined;
  await Dexie.delete(TEST_DATABASE_NAME);
});

describe("saveStoragePersistence", () => {
  it("uses the storagePersistence meta key that data-export-import reads", () => {
    expect(STORAGE_PERSISTENCE_META_KEY).toBe("storagePersistence");
  });

  it("stores the check result under the storagePersistence meta key", async () => {
    const db = createDatabase();
    const state = {
      persisted: false,
      supported: true,
      checkedAt: "2026-11-30T10:00:00.000Z",
    };

    await saveStoragePersistence(db, state);

    expect(await db.meta.get("storagePersistence")).toEqual({
      key: "storagePersistence",
      value: state,
    });
  });

  it("replaces the previous result with the latest check", async () => {
    const db = createDatabase();
    await saveStoragePersistence(db, {
      persisted: false,
      supported: true,
      checkedAt: "2026-11-29T10:00:00.000Z",
    });
    const latest = {
      persisted: true,
      supported: true,
      checkedAt: "2026-11-30T10:00:00.000Z",
    };

    await saveStoragePersistence(db, latest);

    expect(await db.meta.toArray()).toEqual([
      { key: "storagePersistence", value: latest },
    ]);
  });

  it("rejects when the database is closed", async () => {
    const db = createDatabase();
    db.close({ disableAutoOpen: true });

    await expect(
      saveStoragePersistence(db, {
        persisted: true,
        supported: true,
        checkedAt: "2026-11-30T10:00:00.000Z",
      }),
    ).rejects.toThrow();
  });
});
